import { test, expect } from '@playwright/test';
import { setupMap, readyMap, chooseLocalPlace, routeLocally } from './helpers/unified.js';

test('reload, new tab, local details, favorites and recent places work without any API request', async ({ page, context }) => {
  const calls = await setupMap(page); await readyMap(page);
  await context.setOffline(true); await page.reload();
  await expect(page.getByTestId('map-status')).toContainText('Offline');
  const before = calls.length;
  await chooseLocalPlace(page);
  await page.getByRole('button', { name: 'Lưu yêu thích', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Bỏ lưu địa điểm' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Đóng chi tiết địa điểm' }).click();
  await page.getByRole('button', { name: 'Đã lưu / Gần đây' }).click();
  const dialog = page.getByRole('dialog', { name: 'Bộ sưu tập trên thiết bị' });
  await dialog.getByRole('button', { name: 'Đã lưu (1)', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Chi tiết Mì Quảng Bà Mua', exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Gần đây', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Chi tiết Mì Quảng Bà Mua', exact: true })).toBeVisible();
  const next = await context.newPage(); await next.goto('/map');
  await expect(next.getByTestId('map-status')).toContainText('Offline');
  await next.getByRole('button', { name: 'Đã lưu / Gần đây' }).click();
  await expect(next.getByRole('button', { name: 'Đã lưu (1)', exact: true })).toBeVisible();
  expect(calls.length).toBe(before);
});

test('the shared directions panel computes walking and motorbike routes from local roads', async ({ page, context }) => {
  const calls = await setupMap(page); await readyMap(page);
  await context.setOffline(true); const before = calls.length;
  await chooseLocalPlace(page); await routeLocally(page);
  await page.getByRole('button', { name: 'Phương tiện: Xe máy (ước tính)', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Kết quả chỉ đường' })).toBeVisible();
  expect(calls.length).toBe(before);
  await page.getByRole('button', { name: 'Đóng bảng chỉ đường', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Kết quả chỉ đường' })).toHaveCount(0);
});

test('the same assistant clarifies an area, opens a local recommendation and preserves its conversation', async ({ page, context }, info) => {
  const calls = await setupMap(page); await readyMap(page);
  await context.setOffline(true); const before = calls.length;
  if (info.project.name === 'mobile') await page.getByRole('button', { name: 'Mở trợ lý AI', exact: true }).click();
  await page.getByRole('textbox', { name: 'Hỏi trợ lý MapAI', exact: true }).fill('Tìm quán ăn tối ngon');
  await page.getByRole('button', { name: 'Gửi câu hỏi', exact: true }).click();
  await expect(page.getByText('Bạn muốn tìm ở khu vực nào?', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Quanh Cầu Rồng', exact: true }).click();
  const suggestion = page.locator('#map-chat article').first().getByRole('button', { name: 'Mở trên bản đồ', exact: true });
  await expect(suggestion).toBeVisible(); await suggestion.click();
  await expect(page.getByRole('button', { name: 'Dẫn đường', exact: true })).toBeVisible();
  if (info.project.name === 'mobile') {
    await page.getByRole('button', { name: 'Đóng chi tiết địa điểm', exact: true }).click();
    await page.getByRole('button', { name: 'Mở trợ lý AI', exact: true }).click();
  }
  await expect(page.getByText('Tìm quán ăn tối ngon', { exact: true })).toBeVisible();
  expect(calls.length).toBe(before);
});

test('empty search discloses package bounds and utility categories use packaged OSM', async ({ page, context }) => {
  await setupMap(page); await readyMap(page); await context.setOffline(true);
  await page.getByRole('textbox', { name: 'Tìm địa điểm, địa chỉ', exact: true }).fill('not-an-existing-place-1234');
  await expect(page.getByRole('status').filter({ hasText: 'Chưa tìm thấy trong gói dữ liệu Offline Đà Nẵng' })).toBeVisible();
  await page.getByRole('button', { name: 'Xóa từ khóa', exact: true }).click();
  await page.getByRole('button', { name: 'Trạm xăng', exact: true }).click();
  await expect(page.getByText(/Tìm thấy [1-9]\d* Trạm xăng tại Đà Nẵng!/)).toBeVisible();
});

test('simulation keeps the same map and deleting/reinstalling the package preserves saved places', async ({ page, context }) => {
  const calls = await setupMap(page); await readyMap(page);
  const canvas = await page.locator('.maplibregl-canvas').elementHandle();
  await page.getByRole('button', { name: 'Quản lý dữ liệu bản đồ', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Dữ liệu offline Đà Nẵng' });
  await dialog.getByRole('switch', { name: 'Giả lập Offline' }).click();
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  await expect(page.getByTestId('map-status')).toContainText('Giả lập Offline');
  expect(await canvas.evaluate(n => n === document.querySelector('.maplibregl-canvas'))).toBe(true);
  const before = calls.length;
  await chooseLocalPlace(page);
  await page.getByRole('button', { name: 'Lưu yêu thích', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Bỏ lưu địa điểm', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Đóng chi tiết địa điểm', exact: true }).click();
  await page.getByRole('button', { name: 'Quản lý dữ liệu bản đồ', exact: true }).click();
  await dialog.getByRole('button', { name: 'Xóa gói bản đồ', exact: true }).click();
  await dialog.getByRole('button', { name: 'Xác nhận xóa gói bản đồ khỏi thiết bị', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Tải gói Đà Nẵng', exact: true })).toBeDisabled();
  await context.setOffline(true); await context.setOffline(false);
  await expect(page.getByTestId('map-status')).toContainText('Giả lập Offline');
  expect(calls.length).toBe(before);
  await dialog.getByRole('switch', { name: 'Giả lập Offline' }).click();
  await dialog.getByRole('button', { name: 'Tải gói Đà Nẵng', exact: true }).click();
  await expect(dialog.getByText('32 địa điểm', { exact: false })).toBeVisible();
  await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.getByRole('button', { name: 'Đã lưu / Gần đây', exact: true }).click();
  const saved = page.getByRole('dialog', { name: 'Bộ sưu tập trên thiết bị' });
  await saved.getByRole('button', { name: 'Đã lưu (1)', exact: true }).click();
  await expect(saved.getByRole('button', { name: 'Chi tiết Mì Quảng Bà Mua', exact: true })).toBeVisible();
});

async function offlineChat(page, context, info) {
  const calls = await setupMap(page);
  await readyMap(page);
  await context.setOffline(true);
  await expect(page.getByTestId('map-status')).toContainText('Offline');
  const before = calls.length;
  if (info.project.name === 'mobile') await page.getByRole('button', { name: 'Mở trợ lý AI', exact: true }).click();
  const send = async text => {
    await page.getByRole('textbox', { name: 'Hỏi trợ lý MapAI', exact: true }).fill(text);
    await page.getByRole('button', { name: 'Gửi câu hỏi', exact: true }).click();
  };
  return { send, checkOffline: () => expect(calls.length).toBe(before) };
}

test('multi-turn offline chat updates radius, rejects a missing result, then routes locally', async ({ page, context }, info) => {
  const { send, checkOffline } = await offlineChat(page, context, info);
  await send('Tìm quán cà phê quanh Cầu Rồng trong bán kính 2 km.');
  await expect(page.getByText(/Có 2 kết quả .*2000 m/)).toBeVisible();
  await send('Thu hẹp còn 1 km.');
  await expect(page.getByText(/Có 1 kết quả .*1000 m/)).toBeVisible();
  await send('Chỉ đường đi bộ tới quán thứ hai.');
  await expect(page.getByText(/Danh sách hiện có 1 kết quả/)).toBeVisible();
  await send('Mở rộng thành 1,6 km');
  await expect(page.getByText(/Có 2 kết quả .*1600 m/)).toBeVisible();
  await send('Chỉ đường đi bộ tới quán thứ hai.');
  await expect(page.getByText(/Bạn muốn xuất phát từ đâu để đến Long Cà Phê/)).toBeVisible();
  await send('Từ Cầu Rồng');
  await expect(page.getByRole('region', { name: 'Kết quả chỉ đường' })).toBeVisible();
  checkOffline();
});

test('offline chat finds a café around VKU and routes from campus', async ({ page, context }, info) => {
  const { send, checkOffline } = await offlineChat(page, context, info);
  await send('Tìm quán cà phê quanh VKU trong bán kính 1 km.');
  await expect(page.locator('#map-chat article').getByText('Tiệm cà phê Nắng', { exact: true })).toBeVisible();
  await send('Chỉ đường đi bộ đến số 1');
  await expect(page.getByText(/Bạn muốn xuất phát từ đâu để đến Tiệm cà phê Nắng/)).toBeVisible();
  await send('Từ VKU');
  await expect(page.getByPlaceholder('Chọn điểm xuất phát...')).toHaveValue('Đại học Việt Hàn');
  await expect(page.getByPlaceholder('Chọn điểm đến...')).toHaveValue('Tiệm cà phê Nắng');
  await expect(page.getByRole('region', { name: 'Kết quả chỉ đường' })).toBeVisible();
  checkOffline();
});

test('offline nearby food uses the device location at VKU', async ({ page, context }, info) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 15.9750405, longitude: 108.25236025 });
  const { send, checkOffline } = await offlineChat(page, context, info);
  await send('Tìm quán ăn gần đây trong bán kính 1 km');
  await expect(page.getByText(/Tìm thấy 1 địa điểm trong bán kính 1 km\./)).toBeVisible();
  await expect(page.locator('#map-chat article')).toContainText('Bánh bèo sũa dâu nành');
  checkOffline();
});

test('offline chat waits for approval before drawing a stopover route', async ({ page, context }, info) => {
  const { send, checkOffline } = await offlineChat(page, context, info);
  await send('Từ Cầu Rồng đến biển Mỹ Khê, ghé một quán mì Quảng trên đường.');
  await expect(page.getByText(/Ghé Mì Quảng .*phút/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Kết quả chỉ đường' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  await expect(page.getByText(/Điểm ghé · Mì Quảng/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Kết quả chỉ đường' })).toBeVisible();
  checkOffline();
});
