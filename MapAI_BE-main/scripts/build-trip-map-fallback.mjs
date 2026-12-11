import { readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

const offline = new URL('../../MapAI_FE-feature-map-api/public/offline/', import.meta.url)
const output = new URL('../src/MapAI.Infrastructure/Resources/danang-trip-map.json.gz', import.meta.url)
const readJson = async name => JSON.parse(await readFile(new URL(name, offline), 'utf8'))
const [graph, curated, osm, manifest] = await Promise.all(
  ['roads.json', 'places.json', 'osm-pois.json', 'manifest.json'].map(readJson),
)

// Match TripRules.InBounds and keep only roads usable on foot in both directions.
const inBounds = ([lng, lat]) => lng >= 108.150 && lng <= 108.307 && lat >= 15.966 && lat <= 16.142
const parent = graph.nodes.map((_, index) => index)
const sizes = graph.nodes.map(() => 1)

function root(index) {
  while (parent[index] !== index) {
    parent[index] = parent[parent[index]]
    index = parent[index]
  }
  return index
}

const edges = graph.edges.filter(([a, b, , flags]) => (flags & 3) === 3 && inBounds(graph.nodes[a]) && inBounds(graph.nodes[b]))
let largest = 0
for (const [a, b] of edges) {
  const left = root(a), right = root(b)
  if (left === right) continue
  const [bigger, smaller] = sizes[left] >= sizes[right] ? [left, right] : [right, left]
  parent[smaller] = bigger
  sizes[bigger] += sizes[smaller]
  if (sizes[bigger] > sizes[root(largest)]) largest = bigger
}
largest = root(largest)

const nodes = []
const indices = new Map()
graph.nodes.forEach((point, index) => {
  if (root(index) !== largest) return
  indices.set(index, nodes.length)
  nodes.push(point)
})
const roads = edges.filter(([a]) => indices.has(a)).map(([a, b, name]) => ({
  nodes: [indices.get(a), indices.get(b)], name: graph.names[name]?.slice(0, 100) ?? null,
}))

function kind(place) {
  const tags = place.osmTags ?? {}
  if (place.category === 'food' || /^(restaurant|cafe|food_court|fast_food|marketplace)$/.test(tags.amenity)) return 'food'
  if (tags.historic || /^(museum|gallery)$/.test(tags.tourism)) return 'culture'
  if (tags.natural === 'beach' || /^(park|garden)$/.test(tags.leisure)) return 'nature'
  if (place.category === 'sightseeing') return 'culture'
  if (place.category === 'entertainment' || tags.tourism) return 'photos'
  return null
}

const places = [...curated, ...osm.places].flatMap(place => {
  const category = kind(place)
  if (!category || !place.name || !inBounds([place.lng, place.lat])) return []
  const id = place.canonicalId ?? `offline:${place.id}`
  return [{ id, name: place.name.slice(0, 150), kind: category, source: place.osmType ? 'OSM' : 'MapAI',
    lat: place.lat, lng: place.lng, address: place.address?.slice(0, 240) ?? '' }]
})

if (roads.length === 0 || places.length < 16) throw new Error('The bundled walking graph or catalog is incomplete.')
const fallback = { graph: { id: 'danang-walking', downloadedAt: new Date(manifest.sourceDate).toISOString(), nodes, roads }, places }
await writeFile(output, gzipSync(JSON.stringify(fallback), { level: 9 }))
console.log(`Packaged ${nodes.length} connected walking nodes, ${roads.length} roads and ${places.length} places.`)
