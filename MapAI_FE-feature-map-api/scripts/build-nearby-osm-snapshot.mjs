import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { PMTiles, FileSource } from 'pmtiles';

const require = createRequire(import.meta.url);
const decoder = createRequire(require.resolve('vt-pbf'));
const { VectorTile } = decoder('@mapbox/vector-tile');
const Pbf = decoder('pbf');
const offline = new URL('../public/offline/', import.meta.url);
const output = new URL('../../MapAI_BE-main/src/MapAI.Infrastructure/Resources/danang-nearby-osm.json.gz', import.meta.url);
const index = JSON.parse(await readFile(new URL('osm-pois.json', offline), 'utf8'));
const manifest = JSON.parse(await readFile(new URL('manifest.json', offline), 'utf8'));
const tileDate = manifest.tileSource.match(/\/(\d{4})(\d{2})(\d{2})_\d+_pt\//)?.slice(1).join('-');
if (!tileDate || !index.sourceDate) throw new Error('The OSM extracts must identify when they were taken.');

const places = new Map();
for (const { canonicalId, categoryMapping, osmTags, name, lat, lng, address } of index.places) {
  if (categoryMapping === 'bank_atm' && osmTags?.atm !== 'yes') continue;
  places.set(canonicalId, { id: canonicalId, category: categoryMapping === 'bank_atm' ? 'atm' : categoryMapping, name, lat, lng, address, snapshotDate: index.sourceDate.slice(0, 10) });
}

// The utility index covers services and transport. Add named food and other missing categories from the packaged POI layer.
const categories = { restaurant: 'restaurant', fast_food: 'restaurant', cafe: 'cafe', parking: 'parking', charging_station: 'charging_station' };
const [west, south, east, north] = manifest.bounds;
const archive = await readFile(new URL('danang.pmtiles', offline));
const reader = new PMTiles(new FileSource(new File([archive], 'danang.pmtiles')));
const { maxZoom: zoom } = await reader.getHeader();
const tileX = lng => Math.floor((lng + 180) / 360 * 2 ** zoom);
const tileY = lat => Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** zoom);
for (let x = tileX(west); x <= tileX(east); x++) {
  for (let y = tileY(north); y <= tileY(south); y++) {
    const tile = await reader.getZxy(zoom, x, y);
    if (!tile) continue;
    const poi = new VectorTile(new Pbf(new Uint8Array(tile.data))).layers.poi;
    for (let i = 0; i < (poi?.length ?? 0); i++) {
      const feature = poi.feature(i);
      const tags = feature.properties;
      const category = categories[tags.subclass] || categories[tags.class];
      const name = tags['name:vi'] || tags.name || tags.name_en;
      if (!category || !name || feature.type !== 1) continue;
      const [lng, lat] = feature.toGeoJSON(x, y, zoom).geometry.coordinates;
      if (lng < west || lng > east || lat < south || lat > north) continue;
      // Keep the tile feature key separate from real node/way/relation IDs.
      const id = `osm:openfreemap:${feature.id ?? `${lng.toFixed(6)},${lat.toFixed(6)}:${name}`}`;
      places.set(id, { id, category, name, lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), snapshotDate: tileDate });
    }
  }
}

const snapshot = {
  attribution: '© OpenStreetMap contributors, ODbL 1.0. https://www.openstreetmap.org/copyright',
  sources: [index.source, manifest.tileSource],
  bounds: manifest.bounds,
  places: [...places.values()],
};
await writeFile(output, gzipSync(JSON.stringify(snapshot)));
console.log(`Wrote ${places.size} OpenStreetMap places to the backend snapshot.`);
