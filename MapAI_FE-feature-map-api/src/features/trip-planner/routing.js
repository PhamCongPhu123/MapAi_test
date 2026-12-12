const radians = Math.PI / 180
const snapLimitMeters = 250
const indexedGraphs = new WeakMap()

export function distanceMeters([aLng, aLat], [bLng, bLat]) {
  const x = Math.sin((bLat - aLat) * radians / 2)
  const y = Math.sin((bLng - aLng) * radians / 2)
  const h = x * x + Math.cos(aLat * radians) * Math.cos(bLat * radians) * y * y
  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, h)))
}

class MinQueue {
  items = []

  push(node, priority) {
    const entry = { node, priority }
    const items = this.items
    let index = items.length
    items.push(entry)
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2)
      if (items[parent].priority <= priority) break
      items[index] = items[parent]
      index = parent
    }
    items[index] = entry
  }

  pop() {
    const items = this.items
    const first = items[0]
    const last = items.pop()
    if (items.length === 0) return first
    let index = 0
    while (index * 2 + 1 < items.length) {
      let child = index * 2 + 1
      if (child + 1 < items.length && items[child + 1].priority < items[child].priority) child += 1
      if (items[child].priority >= last.priority) break
      items[index] = items[child]
      index = child
    }
    items[index] = last
    return first
  }
}

function graphIndex(graph) {
  let index = indexedGraphs.get(graph)
  if (index) return index

  index = Array.from({ length: graph.nodes.length }, () => [])
  for (const road of graph.roads) {
    for (let i = 1; i < road.nodes.length; i++) {
      const from = road.nodes[i - 1]
      const to = road.nodes[i]
      const meters = distanceMeters(graph.nodes[from], graph.nodes[to])
      index[from].push({ node: to, meters, name: road.name })
      index[to].push({ node: from, meters, name: road.name })
    }
  }
  indexedGraphs.set(graph, index)
  return index
}

function nearest(nodes, place) {
  let node = -1
  let best = Infinity
  const latitudeScale = Math.cos(place.lat * radians)
  for (let i = 0; i < nodes.length; i++) {
    const lat = nodes[i][1] - place.lat
    const lng = (nodes[i][0] - place.lng) * latitudeScale
    const squared = lat * lat + lng * lng
    if (squared < best) {
      node = i
      best = squared
    }
  }
  const meters = node < 0 ? Infinity : distanceMeters([place.lng, place.lat], nodes[node])
  return meters <= snapLimitMeters ? { node, meters } : null
}

function findPath(nodes, edges, start, target) {
  const previous = new Int32Array(nodes.length).fill(-1)
  const roads = []
  const best = new Float64Array(nodes.length).fill(Infinity)
  const queue = new MinQueue()
  const estimate = (node) => distanceMeters(nodes[node], nodes[target])

  best[start] = 0
  queue.push(start, estimate(start))
  while (queue.items.length) {
    const { node, priority } = queue.pop()
    if (priority > best[node] + estimate(node)) continue
    if (node === target) {
      const path = []
      for (let position = target; position !== -1; position = previous[position]) path.push(position)
      return { path: path.reverse(), best, roads }
    }
    for (const edge of edges[node]) {
      const meters = best[node] + edge.meters
      if (meters >= best[edge.node]) continue
      best[edge.node] = meters
      previous[edge.node] = node
      roads[edge.node] = edge.name
      queue.push(edge.node, meters + estimate(edge.node))
    }
  }
  return null
}

function heading(from, to) {
  const angle = Math.atan2((to[0] - from[0]) * Math.cos(from[1] * radians), to[1] - from[1])
  return angle / radians
}

function walkingSteps(path, nodes, roads, best) {
  const steps = []
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1]
    const to = path[i]
    const name = roads[to] || 'lối đi bộ'
    const length = best[to] - best[from]
    const turn = i === 1 ? 0
      : (heading(nodes[from], nodes[to]) - heading(nodes[path[i - 2]], nodes[from]) + 540) % 360 - 180
    const last = steps.at(-1)
    if (last?.road === name && Math.abs(turn) < 40) {
      last.meters += length
    } else {
      const instruction = i === 1 ? 'Đi theo' : turn > 40 ? 'Rẽ phải vào' : turn < -40 ? 'Rẽ trái vào' : 'Đi tiếp theo'
      steps.push({ instruction, road: name, meters: length, location: nodes[from] })
    }
  }
  return steps
}

export function routeTripLeg(graph, origin, destination) {
  const from = nearest(graph.nodes, origin)
  const to = nearest(graph.nodes, destination)
  if (!from || !to) throw new Error('Điểm đi hoặc điểm đến nằm ngoài mạng đường đi bộ đã tải.')

  const result = findPath(graph.nodes, graphIndex(graph), from.node, to.node)
  if (!result) throw new Error('Không tìm được đường đi bộ giữa hai điểm trong dữ liệu đã lưu.')

  const { path, best, roads } = result
  return {
    coordinates: path.map((node) => graph.nodes[node]),
    steps: walkingSteps(path, graph.nodes, roads, best),
    meters: best[to.node],
    offsetMeters: Math.max(from.meters, to.meters),
  }
}
