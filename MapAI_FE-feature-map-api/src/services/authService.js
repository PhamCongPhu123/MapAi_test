import API_BASE_URL, { request, saveTokens, clearTokens, decodeToken } from './api';

// The API may return {message}, ProblemDetails {detail}, or validation {errors}.
async function authRequest(path, options, fallback) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, options);
  } catch {
    throw new Error('Không thể kết nối máy chủ. Vui lòng kiểm tra backend và kết nối mạng.');
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const body = payload && typeof payload === 'object' ? payload : {};
    const legacyMessages = {
      'Invalid credentials': 'Email hoặc mật khẩu không chính xác.',
      'Account not active': 'Tài khoản chưa được kích hoạt. Vui lòng xác thực email trước khi đăng nhập.',
      'Email already exists': 'Email đã được đăng ký. Vui lòng đăng nhập hoặc gửi lại email xác thực.',
      'Verification token expired': 'Liên kết xác thực đã hết hạn. Vui lòng gửi lại email xác thực.',
      'Invalid verification token': 'Liên kết xác thực không hợp lệ. Vui lòng gửi lại email xác thực.',
    };
    const recoveryLimit = path === '/auth/forgot-password' && response.status === 429;
    const message = recoveryLimit ? 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau một phút.'
      : body.message || body.detail || Object.values(body.errors || {}).flat().join(' ') || fallback;
    const code = body.code || (path === '/auth/login' && response.status === 401 ? 'INVALID_CREDENTIALS'
      : message === 'Account not active' ? 'EMAIL_NOT_VERIFIED' : undefined);
    const error = new Error(code === 'INVALID_CREDENTIALS' ? 'Email hoặc mật khẩu không chính xác.' : legacyMessages[message] || message);
    error.code = code;
    error.status = response.status;
    throw error;
  }
  return response;
}

// Keep the deadline active while reading the body too. Fetch resolves as soon as headers arrive.
async function registrationRequest(path, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await authRequest(path, { ...options, signal: controller.signal }, 'Đăng ký thất bại');
    if (response.status === 204) return {};
    const body = await response.text();
    return body.trim() ? JSON.parse(body) : {};
  } finally {
    clearTimeout(timer);
  }
}

export const authApi = {
  login: async (credentials) => {
    const response = await authRequest('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials)
    }, 'Đăng nhập thất bại');
    
    const data = await response.json();
    const decoded = decodeToken(data.accessToken);
    const userId = decoded?.sub || decoded?.id || 'unknown'; 
    
    saveTokens(data.accessToken, data.refreshToken, userId);
    return { ...data, userId, decoded };
  },

  getMe: async () => {
    const response = await request('/auth/me');
    if (!response.ok) { const error = new Error('Không thể lấy thông tin người dùng'); error.status = response.status; throw error; }
    return await response.json();
  },

  register: async (userData) => {
    const registrationId = Array.from(crypto.getRandomValues(new Uint8Array(16)),
      byte => byte.toString(16).padStart(2, '0')).join('');
    try {
      return await registrationRequest('/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Registration-Id': registrationId },
        body: JSON.stringify(userData),
      }, 12000);
    } catch (error) {
      if (error.status < 500 || error.code === 'VERIFICATION_EMAIL_UNAVAILABLE') throw error;

      // The insert may have committed before the connection was lost. Never replay the POST.
      const path = `/auth/registration-status/${registrationId}`;
      for (const delay of [0, 2500]) {
        // The original request may still be saving when the first check reaches the API.
        if (delay) await new Promise(resolve => setTimeout(resolve, delay));
        const status = await registrationRequest(path, { cache: 'no-store' }, 3000).catch(() => null);
        if (status?.confirmed === true) return { requiresEmailVerification: false };
      }
      throw new Error('Chưa xác nhận được kết quả đăng ký. Hãy thử đăng nhập bằng email vừa nhập trước khi đăng ký lại.');
    }
  },

  logout: async () => {
    const token = localStorage.getItem('accessToken');
    try {
      await request('/auth/logout', { method: 'POST' });
    } finally {
      if (localStorage.getItem('accessToken') === token) clearTokens();
    }
  },

  forgotPassword: async (email) => {
    const response = await authRequest('/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim() })
    }, 'Yêu cầu thất bại');
    return response;
  },

  verifyEmail: async (userId, token) => {
    const response = await authRequest(`/auth/verify-email?userId=${encodeURIComponent(userId)}&token=${encodeURIComponent(token)}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' }
    }, 'Xác thực email thất bại');
    return response;
  },

  resendVerification: async (email) => {
    const response = await authRequest('/auth/resend-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim() })
    }, 'Không thể gửi email xác thực.');
    return await response.json();
  },

  googleLogin: async (idToken) => {
    const response = await authRequest('/auth/google-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken })
    }, 'Đăng nhập Google thất bại');

    const data = await response.json();
    const decoded = decodeToken(data.accessToken);
    const userId = decoded?.sub || decoded?.id || 'unknown';
    
    saveTokens(data.accessToken, data.refreshToken, userId);
    return { ...data, userId, decoded };
  },

  resetPassword: async (data) => {
    const response = await authRequest('/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }, 'Đặt lại mật khẩu thất bại');
    return response;
  }
};
