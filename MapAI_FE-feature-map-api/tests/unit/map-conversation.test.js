import test from 'node:test';
import assert from 'node:assert/strict';
import { askMapConversation } from '../../src/map/application/mapConversation.js';
import { LANDMARKS } from '../../src/offline/application/constants.js';

const center = LANDMARKS[0];
const search = { center, category: 'cafe', radius: 2000 };
const places = [
  { name: 'Quán A', lat: 16.0612, lng: 108.227 },
  { name: 'Quán B', lat: 16.0612, lng: 108.23 },
];
const online = { mode: () => 'online' };
const context = { search, places };

test('comparison uses the visible result indexes and keeps the recommended route available', async () => {
  const result = await askMapConversation('So sánh các quán vừa tìm', context, {
    service: online,
    ask: async ({ comparisonPlaces }) => {
      assert.deepEqual(comparisonPlaces.map(({ index, name }) => [index, name]), [[1, 'Quán A'], [2, 'Quán B']]);
      assert.equal(comparisonPlaces[0].rating, null);
      return { message: 'Gợi ý quán B.', action: { type: 'COMPARE_RESULT', value: { index: 2 } } };
    },
  });
  assert.deepEqual(result.suggestions, ['Chỉ đường đi bộ đến số 2']);
  assert.equal(result.places, undefined, 'the recommendation leaves the numbered results intact');
});

test('multi-step search uses the named starting place then the first result as the next center', async () => {
  const restaurant = { id: 'noodles', name: 'Mì Quảng A', categoryMapping: 'restaurant', lat: 16.0612, lng: 108.227 };
  const cafe = { id: 'coffee', name: 'Cà phê B', categoryMapping: 'cafe', lat: 16.0612, lng: 108.228 };
  const centers = [];
  const result = await askMapConversation('Gần Cầu Rồng muốn ăn mì Quảng rồi tìm một quán cà phê trong vòng 1 km', {}, {
    service: { ...online, search: async () => [] },
    locate: () => assert.fail('the user specified a starting landmark'),
    findNearby: async ({ lat, lng, category, radius }) => {
      centers.push({ lat, lng, radius });
      return category === 'restaurant' ? [{ ...restaurant, name: 'Nhà hàng khác' }, restaurant] : [cafe];
    },
    ask: async options => {
      assert.equal(options.sequenceSearch, true);
      return { action: { type: 'SEARCH_SEQUENCE', value: { start: 'Cầu Rồng', steps: [
        { category: 'restaurant', query: 'mì Quảng', radius: 2000, aroundPrevious: false },
        { category: 'cafe', radius: 1000, aroundPrevious: true },
      ] } } };
    },
  });
  assert.deepEqual(centers, [
    { lat: center.lat, lng: center.lng, radius: 2000 },
    { lat: restaurant.lat, lng: restaurant.lng, radius: 1000 },
  ]);
  assert.deepEqual(result.places.map(place => place.id), ['noodles', 'coffee']);
});

test('a named bus stop returns one exact match and excludes unrelated stops', async () => {
  const stop = { name: 'Bến xe buýt Việt Hàn', categoryMapping: 'bus', lat: 15.974, lng: 108.254 };
  const service = {
    mode: () => 'offline',
    search: async () => [
      { ...stop, name: 'Bệnh viện Hoàn Mỹ' },
      { ...stop, name: 'Viet Han (to Hoi An)' },
      stop,
    ],
  };
  const ask = () => assert.fail('Named bus stop searches should resolve directly');
  const result = await askMapConversation('Tìm xe buýt Việt Hàn', {}, { service, ask });
  assert.deepEqual(result.places, [stop]);
  const missing = await askMapConversation('Tìm bến xe buýt Không Tồn Tại', {}, { service, ask });
  assert.deepEqual(missing.places, []);
});

test('nearby activity phrases become map searches with no fixed center', async () => {
  for (const mode of ['online', 'offline']) {
    for (const [text, category, radius] of [
      ['Tìm các quán ăn ở gần đây', 'restaurant', 2000],
      ['Tìm chỗ không hợp lệ', null, null],
      ['Đổ xăng gần đây', 'fuel', 5000],
      ['Rút tiền', 'atm', 5000],
      ['Chữa bệnh gần tôi', 'hospital', 5000],
      ['Đi ăn', 'restaurant', 2000],
    ]) {
      const reply = await askMapConversation(text, {}, {
        service: { mode: () => mode },
        ask: async () => {
          assert.equal(category, null, 'a recognized command must not call AI');
          return {};
        },
      });
      if (category) assert.deepEqual(reply.action, { type: 'SEARCH_POIS', value: { category, radius } });
    }
  }
});
function send(text, state = context, action, service = online) {
  return askMapConversation(text, state, { service, ask: async () => {
    assert.ok(action, 'Unexpected call to the model');
    return { action };
  } });
}

test('radius edits preserve named center and reject invalid distances', async () => {
  for (const text of ['Tìm cafe trong bán kính 2 km quanh Cầu Rồng', 'Tìm cà phê quanh Cầu Rồng 2km']) {
    assert.deepEqual((await send(text, {})).action.value, search);
  }
  const reply = await send('Trong vòng nửa cây số thôi nhé', context, { type: 'REFINE_RADIUS', value: { radius: 500 } });
  assert.deepEqual(reply.action.value, { ...search, radius: 500 });
  assert.equal((await send('Thu hẹp còn 0,8 km')).action.value.radius, 800);
  for (const radius of ['-1 km', '0 m', '20,1 km', '50 m']) {
    assert.equal((await send('Bán kính ' + radius)).action, undefined);
  }
  assert.equal((await send('Bán kính 500 m', {})).action, undefined);
});

test('a model ordinal cannot substitute a destination, and GPS failure keeps the chosen result', async () => {
  const action = { type: 'ROUTE_RESULT', value: { index: 2, mode: 'bicycle', destination: places[0] } };
  const { pending } = await send('Cho mình đến địa điểm đứng thứ hai', context, action);
  assert.equal(pending.destination, places[1]);
  const state = { ...context, pending };
  const denied = await askMapConversation('Vị trí hiện tại', state, { service: online, locate: async () => null });
  assert.equal(denied.action, undefined);
  const reply = await send('Cầu Rồng', state);
  assert.equal(reply.action.origin, center);
  assert.equal(reply.action.value, places[1]);
  assert.equal(reply.action.mode, 'bicycle');
  assert.equal(reply.pending, null);
  assert.equal((await send('Chỉ đường tới quán thứ hai', {})).action, undefined);
  assert.equal((await send('Chọn số 2')).selectedPlace, places[1]);
});

test('stopover compares travel times, ignores unreachable places and only routes after approval', async () => {
  const candidates = [...places, { name: 'Quán C', lat: 16.061, lng: 108.228 }];
  const calls = [];
  const service = {
    ...online,
    search: async query => { assert.equal(query, 'quan'); return candidates; },
    route: async (a, b, mode) => {
      calls.push([a.name, b.name, mode]);
      if ([a, b].includes(candidates[2])) throw new Error('Unavailable');
      const duration = [a, b].includes(places[0]) ? 360 : [a, b].includes(places[1]) ? 210 : 300;
      return { duration, distance: 200, geometry: { type: 'LineString', coordinates: [[a.lng, a.lat], [b.lng, b.lat]] },
        legs: [{ steps: [{ maneuver: { type: 'depart' } }, { maneuver: { type: 'arrive' } }] }] };
    },
  };
  const action = { type: 'SUGGEST_STOP', value: { from: 'Cầu Rồng', to: 'Biển Mỹ Khê', query: 'quán', mode: 'foot' } };
  const proposal = await send('Tiện đường muốn ghé quán', {}, action, service);
  assert.equal(proposal.action, undefined);
  assert.equal(proposal.pending.route.stop, places[1]);
  assert.equal(proposal.pending.extraMinutes, 2);
  assert.equal((await send('Hủy', proposal)).pending, null);
  const confirm = await send('Xác nhận', proposal, null, service);
  assert.equal(confirm.action.route.duration, 420);
  assert.equal(confirm.action.route.distance, 400);
  assert.equal(confirm.action.route.legs[0].steps.length, 3);
  assert.equal(calls.length, 7);
});

test('offline transport selection, denied GPS and cancellation do not silently change route mode', async () => {
  const offline = { mode: () => 'offline' };
  const unsupported = await send('Chỉ đường tới quán thứ hai bằng xe đạp', context, null, offline);
  assert.match(unsupported.message, /đi bộ hoặc xe máy/);
  assert.equal(unsupported.action, undefined);
  const walking = await send('Chỉ đường đi bộ tới quán thứ hai', context, null, offline);
  const state = { ...context, pending: walking.pending };
  const denied = await askMapConversation('Vị trí hiện tại', state, { service: offline, locate: async () => null });
  assert.equal(denied.action, undefined);
  assert.equal((await send('Hủy', state, null, offline)).pending, null);
  const motorbike = await send('Chỉ đường đến quán thứ hai bằng xe máy', context, null, offline);
  const reply = await send('Từ Cầu Rồng', motorbike, null, offline);
  assert.equal(reply.action.mode, 'motorbike');
  assert.equal(reply.action.value, places[1]);
});

test('a change of connection during a stopover search stops the comparison before more routing calls', async () => {
  let mode = 'offline';
  let requests = 0;
  const service = {
    mode: () => mode,
    search: async () => { mode = 'online'; return [{ ...places[0], name: 'Mì Quảng' }]; },
    route: async () => {
      requests++;
      return { duration: 180, distance: 300, geometry: { type: 'LineString', coordinates: [[108.2266, 16.0611], [108.2469, 16.0615]] } };
    },
  };
  const result = await send('Từ Cầu Rồng đến Biển Mỹ Khê, ghé một quán mì Quảng trên đường', {}, null, service);
  assert.equal(result.pending, null);
  assert.equal(requests, 1);
});
