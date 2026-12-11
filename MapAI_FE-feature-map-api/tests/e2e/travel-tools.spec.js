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
