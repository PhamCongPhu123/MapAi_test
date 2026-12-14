import { LANDMARKS } from '../../offline/application/constants.js';
import { normalize, distanceMeters } from '../../offline/application/searchEngine.js';
import { utilityCategory, UTILITY_CATEGORIES, validPlace } from '../../places/application/unifiedPlace.js';
import { suggestStop } from './stopover.js';

export const NEARBY_FOOD_RADIUS = 2000;

const ordinals = ['mot', 'hai', 'ba', 'tu', 'nam', 'sau', 'bay', 'tam', 'chin', 'muoi'];
const nearMe = /^(?:vi tri (?:hien tai|cua toi)|day|toi|cho toi|gps|my location|here|me)$/;

function travelMode(text) {
  if (/\b(xe dap|bicycle|cycling)\b/.test(text)) return 'bicycle';
  if (/\b(o to|driving|car)\b/.test(text)) return 'driving';
  if (/\bxe may\b/.test(text)) return 'motorbike';
  return 'foot';
}

function matchesLandmark(landmark, key) {
  return normalize(landmark.name) === key || landmark.aliases?.some(alias => normalize(alias) === key);
}

async function resolvePlace(name, service, center) {
  const key = normalize(name);
  if (center && matchesLandmark(center, key)) return center;
  const landmark = LANDMARKS.find(item => matchesLandmark(item, key));
  if (landmark) return landmark;
  const matches = (await service.search(name)).filter(validPlace);
  return matches.find(place => normalize(place.name) === key) ||
    matches.find(place => normalize(place.name).startsWith(key + ' '));
}

function parseRadius(text) {
  const match = text.match(/(-?\d+(?:[.,]\d+)?)\s*(km|m)\b/i);
  if (!match) return null;
  return Math.round(Number(match[1].replace(',', '.')) * (match[2].toLowerCase() === 'km' ? 1000 : 1));
}

async function nearby(search, service, en) {
  const { category, center, radius } = search;
  if (!Number.isInteger(radius) || radius < 100 || radius > 20000) {
    return { message: en ? 'Choose a radius from 100 m to 20 km.' : 'Hãy chọn bán kính từ 100 m đến 20 km.' };
  }
  const [, label, aliases] = UTILITY_CATEGORIES.find(([id]) => id === category);
  const area = center.name || (en ? 'your location' : 'vị trí của bạn');
  if (service.mode() === 'online') {
    return { message: en ? 'Searching around ' + area + '.' : 'Đang tìm ' + label.toLowerCase() + ' quanh ' + area + '.',
      action: { type: 'SEARCH_POIS', value: search } };
  }
  const results = await service.nearby(aliases[0], center.lat, center.lng, radius);
  const places = results.map(place => ({ ...place, distanceMeters: distanceMeters(place, center) }))
    .sort((a, b) => a.distanceMeters - b.distanceMeters).slice(0, 10);
  return {
    message: en ? `Found ${places.length} results within ${radius} m of ${area} offline.`
      : `Có ${places.length} kết quả cho “${label}” trong bán kính ${radius} m quanh ${area} từ dữ liệu offline.`,
    places, search,
  };
}

export function resultSuggestions(search, count, en, online = false) {
  const suggestions = [];
  if (search) {
    const radius = count > 1 ? Math.round(search.radius / 2) : search.radius * 2;
    if (radius >= 100 && radius <= 20000) suggestions.push(en ? `Radius ${radius} m` : `Bán kính ${radius} m`);
  }
  if (count) suggestions.push(en ? 'Walking directions to result 1' : 'Chỉ đường đi bộ đến số 1');
  if (count > 1) suggestions.push(en ? 'Walking directions to result 2' : 'Chỉ đường đi bộ đến số 2');
  if (online && count > 1) suggestions.push(en ? 'Compare the results' : 'So sánh các kết quả vừa tìm');
  return suggestions;
}

function directions(origin, destination, mode, en, route) {
  const via = route?.stop ? (en ? ' via ' : ' qua ') + route.stop.name : '';
  return {
    message: en ? `Routing from ${origin.name} to ${destination.name}${via}.`
      : `Đang tìm đường từ ${origin.name} đến ${destination.name}${via}.`,
    action: { type: 'LOCAL_DIRECTIONS', origin, value: destination, mode, route },
    pending: null, selectedPlace: destination,
  };
}

function chooseResult(index, mode, state, en, selectOnly = false) {
  const places = state.places || [];
  const destination = places[index - 1];
  if (!Number.isInteger(index) || !destination) {
    return { message: en ? `There are ${places.length} results. Choose a listed number or broaden the search.`
      : `Danh sách hiện có ${places.length} kết quả. Hãy chọn số có trong danh sách hoặc mở rộng tìm kiếm.`,
      pending: null, suggestions: resultSuggestions(state.search, places.length, en) };
  }
  if (selectOnly) return {
    selectedPlace: destination, pending: null, focus: true,
    message: en ? 'Selected ' + destination.name : 'Đã chọn ' + destination.name,
    suggestions: [en ? 'Walking directions to result ' + index : 'Chỉ đường đi bộ đến số ' + index],
  };
  const center = state.search?.center;
  const suggestions = [en ? 'My location' : 'Vị trí hiện tại'];
  if (center?.name && !nearMe.test(normalize(center.name))) suggestions.unshift((en ? 'From ' : 'Từ ') + center.name);
  return {
    message: en ? `Where would you like to start the route to ${destination.name}?`
      : `Bạn muốn xuất phát từ đâu để đến ${destination.name}? Chọn vị trí hiện tại hoặc nhập “Từ” kèm tên địa điểm.`,
    selectedPlace: destination, pending: { destination, mode }, suggestions,
  };
}

async function planStopover({ from, to, query, mode = 'foot' }, service, en) {
  const sourceMode = service.mode();
  const failure = message => ({ message, pending: null });
  const unknown = failure(en ? 'Please specify the start, destination and stop.' : 'Hãy nhập rõ điểm đi, điểm đến và nơi muốn ghé.');
  if (![from, to, query].every(name => typeof name === 'string' && normalize(name))) return unknown;
  try {
    const [origin, destination] = await Promise.all([resolvePlace(from, service), resolvePlace(to, service)]);
    if (!origin || !destination || service.mode() !== sourceMode) return unknown;
    const trip = await suggestStop(service, origin, destination, normalize(query), mode);
    if (!trip) return failure(en ? 'No suitable stop was found along the route.' : 'Chưa tìm được điểm ghé phù hợp gần tuyến này.');
    const vehicle = { foot: 'đi bộ', motorbike: 'đi xe máy', bicycle: 'đi xe đạp', driving: 'đi ô tô' }[mode];
    const message = en
      ? `Stopping at ${trip.route.stop.name} between ${origin.name} and ${destination.name} adds about ${trip.extraMinutes} minutes of travel. Use this route?`
      : `Ghé ${trip.route.stop.name} khi ${vehicle} từ ${origin.name} đến ${destination.name} sẽ thêm khoảng ${trip.extraMinutes} phút di chuyển. Bạn muốn đi theo tuyến này?`;
    return { message, pending: trip, suggestions: en ? ['Confirm', 'Cancel'] : ['Xác nhận', 'Hủy'] };
  } catch {
    return failure(en ? 'Unable to compare routes. Check map data or try again later.' : 'Chưa tính được tuyến có điểm ghé. Hãy kiểm tra dữ liệu bản đồ hoặc thử lại sau.');
  }
}

async function runSearchSequence(value, service, locate, findNearby, en) {
  const steps = value?.steps;
  if (!Array.isArray(steps) || steps.length < 2 || steps.length > 3 || steps[0]?.aroundPrevious !== false ||
      steps.some(step => !step || !UTILITY_CATEGORIES.some(([id]) => id === step.category) ||
        !Number.isInteger(step.radius) || step.radius < 100 || step.radius > 20000 ||
        typeof step.aroundPrevious !== 'boolean' || (step.query != null && typeof step.query !== 'string'))) {
    return { message: en ? 'Please specify the places to find in order.' : 'Hãy nêu rõ từng điểm bạn muốn tìm theo thứ tự.' };
  }
  const start = value.start && !nearMe.test(normalize(value.start)) ? await resolvePlace(value.start, service) : await locate();
  if (!start || !Number.isFinite(start.lat) || !Number.isFinite(start.lng)) {
    return { message: en ? 'Choose a starting place or allow location access.' : 'Chưa lấy được điểm bắt đầu. Hãy nhập tên địa điểm hoặc cho phép định vị.' };
  }
  const places = [];
  for (const [index, step] of steps.entries()) {
    if (service.mode() !== 'online') break;
    const center = step.aroundPrevious ? places.at(-1) : start;
    const [, label] = UTILITY_CATEGORIES.find(([id]) => id === step.category);
    const term = normalize(step.query);
    const query = { lat: center.lat, lng: center.lng, category: step.category, radius: step.radius };
    const [locations, named] = await Promise.allSettled([
      findNearby(query),
      term ? service.search(step.query) : Promise.resolve([]),
    ]);
    if (service.mode() !== 'online') break;
    if (locations.status === 'rejected' && (!term || named.status === 'rejected'))
      return { message: en ? `The map search for step ${index + 1} is unavailable. Try again shortly.`
        : `Dịch vụ tìm kiếm cho bước ${index + 1} đang gián đoạn. Hãy thử lại.`, places, pending: null };
    const results = [
      ...(locations.value || []),
      ...(named.value || []).filter(place => place.categoryMapping === step.category),
    ];
    const candidates = results.filter(validPlace)
      .filter(place => !term || [place.name, place.address, ...(place.tags || [])].some(field => normalize(field).includes(term)))
      .filter(place => !places.some(previous => previous.id === place.id))
      .map(place => ({ ...place, distanceMeters: distanceMeters(center, place) }))
      .filter(place => place.distanceMeters <= step.radius)
      .sort((a, b) => a.distanceMeters - b.distanceMeters);
    if (!candidates.length) {
      const message = en ? `Step ${index + 1}: no match for ${step.query || label} near ${center.name || 'your location'}.`
        : `Bước ${index + 1}: chưa tìm thấy ${step.query || label.toLowerCase()} trong phạm vi ${step.radius} m quanh ${center.name || 'vị trí của bạn'}.`;
      return { message, places, pending: null };
    }
    places.push(candidates[0]);
  }
  return {
    message: en ? `Places in order: ${places.map(place => place.name).join(' → ')}.`
      : `Các điểm theo thứ tự bạn yêu cầu: ${places.map(place => place.name).join(' → ')}.`,
    places, pending: null,
  };
}

// Resolve references only against the ordered snapshot displayed in this map session.
export async function askMapConversation(text, state, { service, locate, findNearby, language, ask }) {
  const en = language === 'en-US';
  const offline = service.mode() === 'offline';
  const key = normalize(text);
  const { pending, search } = state;
  const mode = travelMode(key);
  const unsupportedMode = offline ? ['driving', 'bicycle'].includes(mode) : mode === 'motorbike';
  const modeHelp = { message: offline
    ? (en ? 'Offline routes support walking or motorbike.' : 'Gói offline hỗ trợ đi bộ hoặc xe máy (ước tính).')
    : (en ? 'Online routes support walking, cycling or driving.' : 'Khi online, hãy chọn đi bộ, xe đạp hoặc ô tô.') };
  if (pending && /^(huy|thoi|cancel|bo qua)$/.test(key)) {
    return { message: en ? 'Request cancelled.' : 'Đã hủy yêu cầu.', pending: null };
  }
  if (pending?.route && /^(dong y|xac nhan|di ngay|ok|confirm|yes)$/.test(key)) {
    return directions(pending.origin, pending.destination, pending.mode, en, pending.route);
  }
  const via = key.match(/^(?:chi duong |di )?(?:di bo |xe dap |xe may |o to )?tu (.+?) (?:den|toi) (.+?) ghe (?:qua )?(?:mot )?(?:quan )?(.+?)(?: tren duong)?$/);
  if (via) {
    if (unsupportedMode) return modeHelp;
    return planStopover({ from: via[1], to: via[2], query: via[3], mode }, service, en);
  }
  const refersToResults = /\b(?:trong so|trong danh sach|vua tim|ket qua|cac quan nay|cac dia diem nay|among|from the results)\b/.test(key);
  const compares = (refersToResults && /\b(?:so sanh|compare|nen chon|nen di|phu hop|goi y|recommend|which)\b/.test(key)) ||
    /^(?:so sanh|compare)$/.test(key);
  const requests = key.split(/\b(?:roi|sau do|ke tiep|tiep theo|then|followed by)\b/).map(part => part.trim()).filter(Boolean);
  const sequenceSearch = requests.length >= 2 &&
    requests.every(part => utilityCategory(part) || /\b(?:tim|an|uong|find|eat)\b/.test(part));
  if (compares || sequenceSearch) {
    if (offline) return { message: en ? 'AI comparison and multi-step search need an internet connection.'
      : 'So sánh bằng AI và tìm theo nhiều bước cần kết nối mạng.' };
    if (sequenceSearch && !compares) {
      const reply = await ask({ sequenceSearch: true });
      return reply.action?.type === 'SEARCH_SEQUENCE' ? runSearchSequence(reply.action.value, service, locate, findNearby, en) : reply;
    }
    const comparisonPlaces = (state.places || []).slice(0, 10).map((place, index) => ({
      index: index + 1, name: place.name.slice(0, 255), address: typeof place.address === 'string' ? place.address.slice(0, 240) : null,
      distanceMeters: Number.isFinite(place.distanceMeters) && place.distanceMeters <= 20000 ? Math.round(place.distanceMeters) : null,
      rating: Number.isFinite(place.rating) && place.rating > 0 && place.rating <= 5 ? place.rating : null,
    }));
    if (comparisonPlaces.length < 2) return { message: en ? 'Find at least two places first.' : 'Hãy tìm ít nhất hai địa điểm trước khi yêu cầu so sánh.' };
    const reply = await ask({ comparisonPlaces });
    const index = reply.action?.type === 'COMPARE_RESULT' ? reply.action.value?.index : null;
    if (!comparisonPlaces.some(place => place.index === index)) return reply;
    return { message: reply.message, suggestions: [en ? `Walking directions to result ${index}` : `Chỉ đường đi bộ đến số ${index}`] };
  }

  const missingSearch = { message: en ? 'Search around a place first.' : 'Hãy tìm quanh một địa điểm trước khi đổi bán kính.' };
  const radius = parseRadius(text);
  const areaQuery = normalize(text.replace(/-?\d+(?:[.,]\d+)?\s*(?:km|m)\b/i, ''));
  const simpleQuery = areaQuery
    .replace(/^(?:(?:toi muon|hay|vui long|ban oi) )+/, '')
    .replace(/^(?:tim(?: giup toi| cho toi)?|cho toi|co|find|show|search for) /, '')
    .replace(/^(?:cac|nhung|mot vai|the) /, '');
  const aroundMe = simpleQuery.match(/^(.+?) (?:nao )?(?:o )?(?:gan day|quanh day|gan toi|quanh toi|gan vi tri (?:cua toi|hien tai)|nearby|near me|around me)(?: nao)?(?: (?:trong |voi )?(?:ban kinh|pham vi|within|trong))?$/);
  const phrase = (aroundMe?.[1] ?? simpleQuery).replace(/(cafe|restaurant|shop|station|hospital)s$/, '$1');
  const nearbyCategory = utilityCategory(phrase);
  const impliesNearby = ['do xang', 'rut tien', 'chua benh', 'kham benh', 'di an'].includes(phrase);
  if ((aroundMe || impliesNearby) && nearbyCategory?.alias === phrase && nearbyCategory.id !== 'bank_atm') {
    const defaultRadius = ['restaurant', 'cafe'].includes(nearbyCategory.id) ? NEARBY_FOOD_RADIUS : 5000;
    return {
      message: en ? 'Searching near your current location.' : 'Đang tìm quanh vị trí hiện tại của bạn.',
      action: { type: 'SEARCH_POIS', value: { category: nearbyCategory.id, radius: radius ?? defaultRadius } },
    };
  }
  const around = areaQuery.match(/\b(?:quanh|around|near) (.+?)(?: (?:trong |voi )?(?:ban kinh|pham vi|within|trong))?$/);
  const category = around && utilityCategory(areaQuery.split(/\b(?:quanh|around|near)\b/)[0]);
  if (around && category && category.id !== 'bank_atm' && !nearMe.test(around[1]) && (offline || radius !== null)) {
    const center = await resolvePlace(around[1], service);
    if (offline !== (service.mode() === 'offline')) return missingSearch;
    if (!center) return { message: en ? 'Please specify a more precise center.' : 'Chưa tìm thấy tâm tìm kiếm. Hãy nhập tên địa điểm cụ thể hơn.' };
    return nearby({ center, category: category.id, radius: radius ?? 2000 }, service, en);
  }
  const busPrefix = /^(?:(?:ben |tram )?xe (?:buyt|bus)|bus (?:stop|station)) /;
  const namedStop = simpleQuery.match(busPrefix);
  if (namedStop && !aroundMe && !around && radius === null &&
      !/\b(gan nhat|nearest|closest|theo huong|nhung|cac|danh sach)\b/.test(key)) {
    const name = simpleQuery.slice(namedStop[0].length);
    const results = (await service.search(`ben xe buyt ${name}`))
      .filter(place => place.categoryMapping === 'bus' && validPlace(place));
    const withoutPrefix = place => normalize(place.name).replace(busPrefix, '');
    const best = results.find(place => withoutPrefix(place) === name) ||
      results.find(place => ` ${withoutPrefix(place)} `.includes(` ${name} `));
    return best
      ? { message: en ? `Found ${best.name}.` : `Đã tìm thấy ${best.name}.`, places: [best] }
      : { message: en ? 'No matching bus stop was found.' : 'Chưa tìm thấy bến xe buýt khớp với tên này.', places: [] };
  }
  if (radius !== null && /^(?:hay |vui long )?(thu hep|thu nho|mo rong|tang|giam|con |ban kinh|doi ban kinh|radius|narrow|expand|within)/.test(key)) {
    if (!search) return missingSearch;
    return nearby({ ...search, radius }, service, en);
  }
  const ordinal = key.match(/\b(?:thu|so|result) (\d+|mot|nhat|hai|ba|tu|nam|sau|bay|tam|chin|muoi)(?: (?:bang |di )?(?:xe dap|o to|xe may|di bo))?(?: nhe)?$/);
  if (ordinal && /^(?:hay |vui long )?(?:chi duong|dan duong|di bo|di den|chon|quan|dia diem|ket qua|so |walking directions|directions|choose)/.test(key)) {
    if (unsupportedMode) return modeHelp;
    const number = ordinal[1];
    const index = Number(number) || (number === 'nhat' ? 1 : ordinals.indexOf(number) + 1);
    return chooseResult(index, mode, state, en, /\b(chon|choose)\b/.test(key));
  }
  if (pending && !pending.route) {
    const location = key.replace(/^(?:xuat phat |bat dau )?(tu|from) /, '');
    const gps = nearMe.test(location) && location !== 'toi';
    if (gps || location !== key || LANDMARKS.some(place => matchesLandmark(place, key)) ||
        (search?.center?.name && normalize(search.center.name) === key)) {
      const origin = gps ? await locate() : await resolvePlace(location, service, search?.center);
      if (!origin) return { message: en ? 'Try another starting point.' : 'Chưa lấy được điểm xuất phát. Thử nhập “Từ Cầu Rồng”.' };
      return directions(origin, pending.destination, pending.mode, en);
    }
  }

  const reply = await ask();
  if (reply.action?.type === 'SEARCH_SEQUENCE' && !offline) {
    return runSearchSequence(reply.action.value, service, locate, findNearby, en);
  }
  if (reply.action?.type === 'REFINE_RADIUS') {
    if (!search) return missingSearch;
    return nearby({ ...search, radius: reply.action.value?.radius }, service, en);
  }
  if (reply.action?.type === 'SUGGEST_STOP') {
    if (!['foot', 'bicycle', 'driving'].includes(reply.action.value?.mode)) return modeHelp;
    return planStopover(reply.action.value, service, en);
  }
  if (reply.action?.type === 'ROUTE_RESULT') {
    const { index, mode = 'foot' } = reply.action.value || {};
    if (!['foot', 'bicycle', 'driving'].includes(mode)) return modeHelp;
    return chooseResult(index, mode, state, en);
  }
  if (pending && reply.action) return { ...reply, pending: null };
  return reply;
}
