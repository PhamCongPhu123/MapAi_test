import { distanceMeters, normalize } from '../../offline/application/searchEngine.js';
import { validPlace } from '../../places/application/unifiedPlace.js';

function usableRoute(route) {
  return route?.geometry?.type === 'LineString' && route.geometry.coordinates?.length >= 2 &&
    Number.isFinite(route.duration) && Number.isFinite(route.distance);
}

export async function routeVia(service, origin, stop, destination, mode) {
  const [first, second] = await Promise.all([
    service.route(origin, stop, mode), service.route(stop, destination, mode),
  ]);
  if (!usableRoute(first) || !usableRoute(second)) throw new Error('Chưa tìm được đường qua điểm ghé.');
  const steps = first.legs?.[0]?.steps || [];
  // The directions panel follows a single sequence of maneuvers.
  const through = steps.filter(step => step.maneuver?.type !== 'arrive');
  return {
    stop, source: first.source, notice: first.notice,
    geometry: { type: 'LineString', coordinates: [...first.geometry.coordinates, ...second.geometry.coordinates] },
    distance: first.distance + second.distance, duration: first.duration + second.duration,
    access: [...(first.access || []), ...(second.access || [])],
    legs: [{ steps: [...through, ...(second.legs?.[0]?.steps || [])] }],
  };
}

export async function suggestStop(service, origin, destination, query, mode) {
  const sourceMode = service.mode();
  const [direct, results] = await Promise.all([
    service.route(origin, destination, mode), service.search(query),
  ]);
  if (service.mode() !== sourceMode) return null;
  if (!usableRoute(direct)) throw new Error('Chưa tìm được tuyến trực tiếp để so sánh.');
  const points = direct.geometry.coordinates.map(([lng, lat]) => ({ lng, lat }));
  // Bound the number of routing calls by shortlisting places near the actual path.
  const candidates = results.filter(place => validPlace(place) && normalize(place.name).includes(query))
    .map(place => ({ place, offset: points.reduce((min, point) => Math.min(min, distanceMeters(place, point)), Infinity) }))
    .filter(candidate => candidate.offset <= 2000)
    .sort((a, b) => a.offset - b.offset).slice(0, 3);
  const trips = await Promise.allSettled(candidates.map(({ place }) => routeVia(service, origin, place, destination, mode)));
  const routes = trips.filter(trip => trip.status === 'fulfilled').map(trip => trip.value);
  const best = routes.sort((a, b) => a.duration - b.duration)[0];
  if (!best) return null;
  return { route: best, origin, destination, mode, extraMinutes: Math.max(0, Math.round((best.duration - direct.duration) / 60)) };
}
