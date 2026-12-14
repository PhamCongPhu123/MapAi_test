import { test, expect } from '@playwright/test';
import { mockStreetTiles } from './helpers/basemap';

test('passport can locate the traveler when the catalog is empty and precise GPS times out', async ({ page }) => {
  await page.route('**/api/v1/travel-passport/destinations', route => route.fulfill({
    json: [], headers: { 'access-control-allow-origin': '*' },
  }));
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (success, failure, options) => {
      if (options.enableHighAccuracy) failure({ code: 3 });
      else success({ coords: { latitude: 16.06, longitude: 108.22, accuracy: 150 }, timestamp: Date.now() });
    };
  });

  await page.goto('/travel-passport');
  await expect(page.getByText('Danh mục MapAI hiện chưa có điểm check-in.')).toBeVisible();
  await page.getByRole('button', { name: 'Dùng vị trí của tôi' }).click();

  await expect(page.getByText('Đã xác định vị trí của bạn.')).toBeVisible();
  await expect(page.getByText('Đã lấy vị trí gần đúng. Bật vị trí chính xác để đóng dấu.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Đóng dấu Check-in' })).toHaveCount(0);
});

test('SOS keeps manual addresses and can save a map pin without address text', async ({ page }) => {
  await mockStreetTiles(page);
  await page.route('https://cdn.jsdelivr.net/**', route => route.abort());
  await page.goto('/offline-toolkit');

  await page.getByRole('button', { name: 'Thêm địa chỉ', exact: true }).click();
  await page.getByLabel('Địa chỉ', { exact: true }).fill('100 đường Bạch Đằng');
  await page.getByRole('button', { name: 'Lưu địa chỉ', exact: true }).click();
  await expect(page.locator('.toolkit-address')).toHaveText('100 đường Bạch Đằng');

  await page.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  await page.getByLabel('Địa chỉ', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Chọn trên bản đồ', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Chọn nơi lưu trú trên bản đồ' });
  const confirm = picker.getByRole('button', { name: 'Dùng vị trí này' });
  await expect(confirm).toBeEnabled();
  const before = await picker.locator('.toolkit-stay-map-footer p').textContent();
  await picker.locator('.maplibregl-canvas').click({ position: { x: 75, y: 75 } });
  await expect(picker.locator('.toolkit-stay-map-footer p')).not.toHaveText(before);
  const coordinates = await picker.locator('.toolkit-stay-map-footer p').textContent();
  await confirm.click();
  await page.getByRole('button', { name: 'Lưu địa chỉ', exact: true }).click();

  const savedAddress = page.locator('.toolkit-address');
  const expectedPin = `Tọa độ đã chọn · ${coordinates}`;
  await expect(savedAddress).toHaveText(expectedPin);
  await page.reload();
  await expect(savedAddress).toHaveText(expectedPin);
  await expect(page.getByRole('link', { name: 'Mở trên bản đồ', exact: true })).toHaveAttribute('href', /\/map\?lat=.*&lng=/);
  await page.getByRole('button', { name: 'Phóng to toàn màn hình' }).click();
  await expect(page.getByRole('dialog')).toContainText(coordinates);
});

test('a saved itinerary opens its walking leg in MapAI and keeps other stops available', async ({ page, context }) => {
  test.setTimeout(75000);
  const nodes = [[108.22, 16.06], [108.225, 16.062], [108.229, 16.063]];
  const stop = (name, index) => ({
    slot: index, minutes: 45, costVnd: 0, reason: 'Điểm tham quan', walkMeters: index ? 600 : null,
    place: { id: 'stop-' + index, name, lng: nodes[index][0], lat: nodes[index][1], kind: 'culture', source: 'MapAI' },
  });
  const generate = {
    graph: { id: 'danang-walking', downloadedAt: '2026-10-10T00:00:00Z', nodes, roads: [{ name: 'Đường Bạch Đằng', nodes: [0, 1, 2] }] },
    plan: { title: 'Chuyến đi thử nghiệm', travelers: 2, budgetVnd: 800000, days: [
      { stops: [stop('Bảo tàng Chăm', 0), stop('Cầu Rồng', 1), stop('Chợ Hàn', 2)] },
      { stops: [stop('Bờ sông Hàn', 0), stop('Bảo tàng Đà Nẵng', 2)] },
    ] },
  };
  const revision = structuredClone(generate);
  revision.plan.days[1].stops = [
    { ...stop('Bờ sông Hàn', 0), startMinute: 480 },
    { ...stop('Bảo tàng Mỹ thuật', 1), startMinute: 750 },
    { ...stop('Bảo tàng Đà Nẵng', 2), startMinute: 870 },
  ];
  await page.addInitScript(() => localStorage.setItem('accessToken', `header.${btoa(JSON.stringify({ sub: 'trip-test' }))}.signature`));
  await mockStreetTiles(page);
  const calls = [];
  await page.route('**/api/v1/**', route => {
    const path = new URL(route.request().url()).pathname;
    calls.push(path);
    const response = path.endsWith('/auth/me') ? { id: 'trip-test', fullName: 'Travel Test', role: 'User' }
      : path.endsWith('/trip-planner/generate') ? generate
      : path.endsWith('/trip-planner/revise') ? revision
      : path.endsWith('/trip-planner/sync') ? { ownerId: 'trip-test', trips: [] } : [];
    return route.fulfill({ json: response, headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto('/trip-planner');
  await page.getByRole('button', { name: 'Tạo lịch trình AI' }).click();
  await page.locator('.planner-stop').nth(1).getByRole('button', { name: 'Chỉ đường chặng này' }).click();
  await expect(page).toHaveURL(/\/map\?tripId=.+&day=1&stop=2$/);
  await expect(page.getByText('Tuyến đi bộ từ mạng đường đã lưu.', { exact: false })).toBeVisible();
  await expect(page.getByPlaceholder('Chọn điểm xuất phát...')).toHaveValue('Bảo tàng Chăm');
  await expect(page.locator('.trip-map-pin')).toHaveCount(3);
  await expect(page.locator('.trip-map-pin[aria-current="step"]')).toHaveText('2');
  await context.setOffline(true);
  await expect(page.locator('.map-page')).toHaveAttribute('data-map-mode', 'offline');
  await page.getByRole('button', { name: 'Chặng tiếp theo', exact: true }).click();
  await expect(page.getByPlaceholder('Chọn điểm xuất phát...')).toHaveValue('Cầu Rồng');
  await expect(page.locator('.trip-map-pin[aria-current="step"]')).toHaveText('3');
  await expect(page.getByText('Tuyến đi bộ từ mạng đường đã lưu.', { exact: false })).toBeVisible();
  await context.setOffline(false);

  await page.getByRole('button', { name: 'Ngày tiếp theo', exact: true }).click();
  await expect(page).toHaveURL(/\/map\?tripId=.+&day=2$/);
  await expect(page.locator('.trip-map-pin')).toHaveCount(2);
  await expect(page.locator('.trip-map-pin[aria-current="step"]')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.trip-map-pin')).toHaveCount(2);
  await page.getByRole('link', { name: 'Quay lại lịch trình' }).click();
  await expect(page.getByRole('button', { name: 'Ngày 2', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(calls.filter(path => path.endsWith('/map/direction'))).toEqual([]);

  await page.getByRole('textbox', { name: 'Chỉnh lịch trình bằng AI', exact: true }).fill('Thêm Bảo tàng Mỹ thuật vào lúc 12:30 ngày 2.');
  await page.getByRole('button', { name: 'Tạo bản xem trước' }).click();
  const preview = page.getByRole('region', { name: 'Chỉnh lịch trình bằng AI' });
  await preview.getByRole('button', { name: 'Ngày 2', exact: true }).click();
  await expect(preview.getByText('Bảo tàng Mỹ thuật', { exact: true })).toBeVisible();
  await expect(preview.locator('.planner-slot').filter({ hasText: '12:30' })).toBeVisible();
  const savedTimeline = page.getByRole('region', { name: 'Lịch trình du lịch' }).locator(':scope > ol.planner-timeline');
  await expect(savedTimeline.getByText('Bảo tàng Mỹ thuật', { exact: true })).toHaveCount(0);
  await preview.getByRole('button', { name: 'Áp dụng lịch trình' }).click();
  await expect(savedTimeline.getByText('Bảo tàng Mỹ thuật', { exact: true })).toBeVisible();
  await page.reload();
  await expect(savedTimeline.getByText('Bảo tàng Mỹ thuật', { exact: true })).toBeVisible();
});
