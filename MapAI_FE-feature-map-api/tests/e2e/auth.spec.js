import { test, expect } from '@playwright/test';

const email = 'student@example.com';
const password = 'test-only-password';
const headers = { 'access-control-allow-origin': '*' };

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/**', route => route.fulfill({ json: [], headers }));
});

async function fillLogin(page) {
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.locator('form').getByRole('button', { name: 'Đăng nhập', exact: true }).click();
}

async function fillRegistration(page) {
  await page.goto('/register');
  await expect(page.getByRole('heading', { name: 'Đăng ký MapAI' })).toBeVisible();
  await expect(page.getByText('Yêu cầu cấp quyền', { exact: true })).toHaveCount(0);
  await page.getByLabel('Tên tài khoản', { exact: true }).fill('Sinh viên');
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Tạo tài khoản MapAI' }).click();
}

test('incorrect password shows a clear warning and saves no session', async ({ page }) => {
  await page.route('**/auth/login', route => route.fulfill({
    status: 401, json: { code: 'INVALID_CREDENTIALS', message: 'Invalid credentials' }, headers,
  }));
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Đăng nhập MapAI' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Đăng ký', exact: true })).toBeVisible();
  await fillLogin(page);
  await expect(page.getByRole('alert')).toHaveText('Email hoặc mật khẩu không chính xác.');
  await expect(page.getByRole('button', { name: 'Gửi lại email xác thực' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('accessToken'))).toBeNull();
});

test('unknown email and an empty 401 response still show the credential warning', async ({ page }) => {
  await page.route('**/auth/login', route => route.fulfill({ status: 401, body: '', headers }));
  await page.goto('/login');
  await fillLogin(page);
  await expect(page.getByRole('alert')).toHaveText('Email hoặc mật khẩu không chính xác.');
  await expect(page.getByRole('button', { name: 'Gửi lại email xác thực' })).toHaveCount(0);
});

test('legacy invalid-credentials response is translated instead of a generic login failure', async ({ page }) => {
  await page.route('**/auth/login', route => route.fulfill({ status: 400, headers,
    json: { message: 'Invalid credentials' },
  }));
  await page.goto('/login');
  await fillLogin(page);
  await expect(page.getByRole('alert')).toHaveText('Email hoặc mật khẩu không chính xác.');
});

test('unverified user can resend email and sees cooldown errors', async ({ page }) => {
  await page.route('**/auth/login', route => route.fulfill({
    status: 403, json: { code: 'EMAIL_NOT_VERIFIED', message: 'Bạn chưa xác thực email. Không cần quản trị viên duyệt.' }, headers,
  }));
  let attempts = 0;
  await page.route('**/auth/resend-verification', route => {
    expect(route.request().postDataJSON()).toEqual({ email });
    attempts++;
    return route.fulfill({ status: attempts === 1 ? 200 : 429, headers,
      json: attempts === 1 ? { message: 'Liên kết xác thực mới đã được gửi. Vui lòng kiểm tra Spam.' }
        : { code: 'VERIFICATION_COOLDOWN', message: 'Vui lòng chờ 60 giây giữa hai lần gửi email xác thực.' },
    });
  });
  await page.goto('/login');
  await fillLogin(page);
  await expect(page.getByRole('alert')).toContainText('Bạn chưa xác thực email');
  const resend = page.getByRole('button', { name: 'Gửi lại email xác thực' });
  await resend.click();
  await expect(page.getByRole('status')).toContainText('Liên kết xác thực mới đã được gửi');
  await resend.click();
  await expect(page.getByRole('alert')).toContainText('Vui lòng chờ 60 giây');
  expect(attempts).toBe(2);
});

test('registration without email verification leads directly to sign-in', async ({ page }) => {
  let registration;
  await page.route('**/auth/register', route => {
    registration = route.request().postDataJSON();
    return route.fulfill({ json: {
      requiresEmailVerification: false,
      message: 'Đăng ký thành công. Bạn có thể đăng nhập ngay.',
    }, headers });
  });
  await fillRegistration(page);
  await expect(page).toHaveURL(/\/login$/);
  expect(registration).toEqual({ fullName: 'Sinh viên', email, password });
  await expect(page.getByRole('textbox', { name: 'Email', exact: true })).toHaveValue(email);
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveValue('');
  await expect(page.getByRole('status')).toHaveText('Đăng ký thành công. Bạn có thể đăng nhập ngay.');
  await expect(page.getByRole('button', { name: 'Gửi lại email xác thực' })).toHaveCount(0);
});

test('registration recovers a saved account when the POST response hangs', async ({ page }) => {
  let attempts = 0;
  let checks = 0;
  let registrationId;
  await page.route('**/auth/register', route => {
    attempts++;
    registrationId = route.request().headers()['x-registration-id'];
    // Leave the response pending until the browser aborts it.
  });
  await page.route('**/auth/registration-status/*', route => {
    expect(registrationId).toMatch(/^[a-f0-9]{32}$/);
    expect(new URL(route.request().url()).pathname).toBe(`/api/v1/auth/registration-status/${registrationId}`);
    checks++;
    return route.fulfill({ json: { confirmed: checks === 2 }, headers });
  });
  await fillRegistration(page);
  await expect(page.getByRole('button', { name: 'Đang tạo tài khoản…' })).toBeDisabled();
  await expect(page).toHaveURL(/\/login$/, { timeout: 24000 });
  await expect(page.getByRole('status')).toContainText('Đăng ký thành công');
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue(email);
  expect(attempts).toBe(1);
  expect(checks).toBe(2);
});

test('unconfirmed registration stops loading and lets the user try signing in', async ({ page }) => {
  await page.route('**/auth/register', route => route.abort());
  await page.route('**/auth/registration-status/*', route => route.fulfill({ json: { confirmed: false }, headers }));
  await fillRegistration(page);
  await expect(page.getByRole('alert')).toContainText('Chưa xác nhận được kết quả đăng ký');
  await expect(page.getByRole('button', { name: 'Tạo tài khoản MapAI' })).toBeEnabled();
  await page.getByRole('button', { name: 'Đăng nhập ngay' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue(email);
  await expect(page.getByText(/Đăng ký thành công/)).toHaveCount(0);
});

test('registration errors keep the server message and do not check for success', async ({ page }) => {
  let statusChecks = 0;
  await page.route('**/auth/register', route => route.fulfill({
    status: 409, json: { code: 'EMAIL_EXISTS', message: 'Email này đã được đăng ký.' }, headers,
  }));
  await page.route('**/auth/registration-status/*', route => {
    statusChecks++;
    return route.fulfill({ json: { confirmed: true }, headers });
  });
  await fillRegistration(page);
  await expect(page.getByRole('alert')).toHaveText('Email này đã được đăng ký.');
  expect(statusChecks).toBe(0);
});

test('older APIs can still show required verification instructions on login', async ({ page }) => {
  let registration;
  await page.route('**/auth/register', route => {
    registration = route.request().postDataJSON();
    return route.fulfill({ json: { requiresEmailVerification: true }, headers });
  });
  await fillRegistration(page);
  await expect(page).toHaveURL(/\/login$/);
  expect(registration).not.toHaveProperty('role');
  await expect(page.getByRole('textbox', { name: 'Email', exact: true })).toHaveValue(email);
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveValue('');
  await expect(page.getByRole('status')).toContainText('không cần chờ quản trị viên duyệt');
  await expect(page.getByRole('button', { name: 'Gửi lại email xác thực' })).toBeVisible();
});

test('SMTP failure explains that the account exists and offers resend instead of registering again', async ({ page }) => {
  await page.route('**/auth/register', route => route.fulfill({ status: 503, headers,
    json: { code: 'VERIFICATION_EMAIL_UNAVAILABLE', message: 'Tài khoản chưa được xác thực vì không gửi được email. Vui lòng thử Gửi lại email xác thực.' },
  }));
  await fillRegistration(page);
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('status')).toContainText('không gửi được email');
  await expect(page.getByRole('button', { name: 'Gửi lại email xác thực' })).toBeVisible();
});

test('email link is verified once under React StrictMode and preserves Base64 characters', async ({ page }) => {
  let attempts = 0;
  await page.route('**/auth/verify-email?**', async route => {
    attempts++;
    expect(new URL(route.request().url()).searchParams.get('token')).toBe('a+b/c==');
    await new Promise(resolve => setTimeout(resolve, 100));
    await route.fulfill({ status: attempts === 1 ? 200 : 400, json: {}, headers });
  });
  await page.goto('/verify-email?userId=test&token=a%2Bb%2Fc%3D%3D');
  await expect(page.getByRole('heading', { name: 'Xác thực thành công' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Xác thực thất bại' })).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(attempts).toBe(1);
  await page.getByRole('link', { name: 'Đi đến Đăng nhập' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('status')).toHaveText('Email đã được xác thực thành công. Bạn có thể đăng nhập.');
});

test('refreshing or reopening a completed link keeps the success result without contradictory toast', async ({ page }) => {
  let attempts = 0;
  await page.route('**/auth/verify-email?**', route => {
    attempts++;
    return route.fulfill({ status: 200, json: { message: 'Email verified' }, headers });
  });
  const url = '/verify-email?userId=test&token=completed';
  await page.goto(url);
  await expect(page.getByRole('heading', { name: 'Xác thực thành công' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Xác thực thành công' })).toBeVisible();
  await page.getByRole('link', { name: 'Đi đến Đăng nhập' }).click();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Xác thực thành công' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByText('Xác thực thất bại', { exact: true })).toHaveCount(0);
  await expect(page.locator('.app-toasts')).toBeEmpty();
  // Back/forward cache may restore the successful page without a third request.
  expect(attempts).toBeGreaterThanOrEqual(2);
  expect(attempts).toBeLessThanOrEqual(3);
});

test('switching email links clears the previous success while the next result is loading', async ({ page }) => {
  let finishExpired;
  await page.route('**/auth/verify-email?**', async route => {
    const isExpired = new URL(route.request().url()).searchParams.get('token') === 'expired';
    if (isExpired) await new Promise(resolve => { finishExpired = resolve; });
    await route.fulfill({ status: isExpired ? 400 : 200, headers,
      json: isExpired ? { code: 'VERIFICATION_EXPIRED', message: 'Liên kết xác thực đã hết hạn.' } : {},
    });
  });
  await page.goto('/verify-email?userId=test&token=completed');
  await expect(page.getByRole('heading', { name: 'Xác thực thành công' })).toBeVisible();
  await page.evaluate(() => {
    history.pushState({}, '', '/verify-email?userId=test&token=expired');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await expect(page.getByRole('heading', { name: 'Đang xác thực tài khoản' })).toBeVisible();
  await expect(page.getByText('Email đã được xác thực thành công!', { exact: false })).toHaveCount(0);
  await expect.poll(() => Boolean(finishExpired)).toBe(true);
  finishExpired();
  await expect(page.getByRole('heading', { name: 'Xác thực thất bại' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveText('Liên kết xác thực đã hết hạn.');
  await expect(page.locator('.app-toasts')).toBeEmpty();
});

test('expired email link displays recovery instructions from the API', async ({ page }) => {
  await page.route('**/auth/verify-email?**', route => route.fulfill({ status: 400, headers,
    json: { code: 'VERIFICATION_EXPIRED', message: 'Liên kết xác thực đã hết hạn. Vui lòng gửi lại email xác thực.' },
  }));
  await page.goto('/verify-email?userId=test&token=expired');
  await expect(page.getByRole('heading', { name: 'Xác thực thất bại' })).toBeVisible();
  await expect(page.getByText('Bạn có thể gửi lại email xác thực từ trang đăng nhập.')).toBeVisible();
});

test('network failure and non-JSON server error produce readable login errors', async ({ page }) => {
  let attempts = 0;
  await page.route('**/auth/login', route => {
    attempts++;
    if (attempts === 1) return route.abort('failed');
    return route.fulfill({ status: 502, body: '<html>Bad gateway</html>', contentType: 'text/html', headers });
  });
  await page.goto('/login');
  await fillLogin(page);
  await expect(page.getByRole('alert')).toContainText('Không thể kết nối máy chủ');
  await page.locator('form').getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Đăng nhập thất bại');
});
