import { readCounter } from './counter'
import { items } from '../collection'
import { center, gridSize, maxSlots, type Grid } from './grid'
import { assign, resolvePairs, twin } from './assign'

export type Match = {
  index: number
  score: number
  reason: string
  alternative: number
}

const points: [number, number][] = []
for (let y = -6; y <= 6; y++) {
  for (let x = -6; x <= 6; x++) {
    if (x * x + y * y <= 36) points.push([x / 6, y / 6])
  }
}

// Bilinear samples, zero mean and unit length, so a dot product is NCC.
function patch(
  image: ImageData,
  x: number,
  y: number,
  rx: number,
  ry: number,
  xy = 0,
  yx = 0,
  red = 0,
  blue = 0,
) {
  const values = new Float32Array(points.length)
  const { data, width } = image
  function luma(i: number) {
    return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
  }
  let sum = 0,
    squared = 0,
    chroma = 0
  for (let k = 0; k < points.length; k++) {
    const px = x + points[k][0] * rx + points[k][1] * xy,
      py = y + points[k][1] * ry + points[k][0] * yx
    const i = (Math.floor(py) * width + Math.floor(px)) * 4
    const j = i + width * 4
    const fx = px - Math.floor(px),
      fy = py - Math.floor(py)
    const val =
      ((1 - fx) * luma(i) + fx * luma(i + 4)) * (1 - fy) + ((1 - fx) * luma(j) + fx * luma(j + 4)) * fy
    values[k] = val
    sum += val
    squared += val * val
    const r = data[i] - red,
      g = data[i + 1],
      b = data[i + 2] - blue
    chroma += Math.max(r, g, b) - Math.min(r, g, b)
  }
  const mean = sum / points.length
  const norm = Math.sqrt(Math.max(1, squared - sum * mean))
  for (let k = 0; k < values.length; k++) values[k] = (values[k] - mean) / norm
  return { values, color: chroma / points.length }
}

function correlation(a: Float32Array, b: Float32Array) {
  let dot = 0
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i]
  return dot
}

// A photographed monitor tints the whole gray group. Measure both the
// tint and its variation across several icons, including dark and bright art.
function cast(image: ImageData, slots: ReturnType<typeof center>[]) {
  const reds: number[] = [],
    blues: number[] = []
  const median = (a: number[]) => [...a].sort((a, b) => a - b)[Math.floor(a.length / 2)]
  for (const pt of slots.slice(-12).reverse()) {
    for (const [x, y] of points) {
      const u = Math.round(pt.x + x * pt.dx * 0.18)
      const v = Math.round(pt.y + y * pt.dy * 0.18)
      const i = (v * image.width + u) * 4
      reds.push(image.data[i] - image.data[i + 1])
      blues.push(image.data[i + 2] - image.data[i + 1])
    }
  }
  for (const count of [12, 4, 1]) {
    const n = count * points.length
    const red = median(reds.slice(0, n)),
      blue = median(blues.slice(0, n))
    let residual = 0
    for (let i = 0; i < n; i++) {
      const r = reds[i] - red,
        b = blues[i] - blue
      residual += Math.max(r, 0, b) - Math.min(r, 0, b)
    }
    // A mix of gray and colored icons has a high residual even when
    // the median is gray. Retry on a shorter suffix near completion.
    const noise = residual / n
    if (noise > (count === 1 ? 12 : 24)) continue
    return { red, blue, threshold: Math.max(16, 1.6 * noise + 6) }
  }
  return { red: 0, blue: 0, threshold: 16 }
}

// Maximize evidence for one color/gray transition.
function split(colors: number[], threshold: number) {
  const evidence = [0]
  let boundary = 0
  for (const color of colors) {
    const vote = Math.max(-1, Math.min(1, (color - threshold) / 7))
    const score = evidence[evidence.length - 1] + vote
    if (score > evidence[boundary]) boundary = evidence.length
    evidence.push(score)
  }
  // An isolated blue icon can look gray on a tinted display. Only flag
  // colors that could actually move the collected/missing boundary.
  const cutoff = evidence[boundary] - 0.75
  let first = 0,
    last = colors.length
  while (evidence[first] <= cutoff) first++
  while (evidence[last] <= cutoff) last--
  return { boundary, first, last }
}

export function match(
  image: ImageData,
  atlas: ImageData,
  grid: Grid,
  local: (ImageData | null)[] = [],
  size?: number,
  photo = false,
) {
  const count = size ?? gridSize(image, grid)
  if (!Number.isInteger(count) || count < 12 || count > maxSlots) {
    throw new Error('Check the number of souvenirs and include the whole grid.')
  }
  const slots = Array.from({ length: count }, (_, i) => center(grid, i))
  for (const { x, y, dx, dy, xy, yx } of slots) {
    const w = Math.hypot(dx, xy) * 0.32,
      h = Math.hypot(dy, yx) * 0.32
    if (!(dx >= 8 && dy >= 8 && x >= w && y >= h && x + w < image.width - 1 && y + h < image.height - 1)) {
      throw new Error('Keep all icons in view and check the grid alignment.')
    }
  }
  const reference = items.map(
    ({ index }) => patch(atlas, (index % 16) * 32 + 15.5, Math.floor(index / 16) * 32 + 15.5, 12, 12).values,
  )
  for (const crop of local) {
    reference.push(crop ? patch(crop, 19.5, 19.5, 15, 15).values : new Float32Array(points.length))
  }
  const { red, blue, threshold } = photo ? cast(image, slots) : { red: 0, blue: 0, threshold: 12 }
  function sample(i: number, scale: number, dx = 0, dy = 0) {
    const pt = slots[i]
    return patch(
      image,
      pt.x + dx * pt.dx,
      pt.y + dy * pt.dy,
      pt.dx * scale,
      pt.dy * scale,
      pt.xy * scale,
      pt.yx * scale,
      red,
      blue,
    )
  }

  // First estimate the common artwork scale, independent of decorative frames.
  let scale = 0.225,
    best = 0
  for (let radius = 0.16; radius <= 0.28; radius += 0.015) {
    let total = 0
    for (let i = 0; i < count; i += 3) {
      const { values } = sample(i, radius)
      let high = 0
      for (const ref of reference) high = Math.max(high, correlation(values, ref))
      total += high
    }
    if (total > best) {
      scale = radius
      best = total
    }
  }

  const offsets = [-0.022, 0, 0.022]
  const colors: number[] = []
  const scores = Array.from({ length: count }, (_, i) => {
    colors.push(sample(i, scale * 0.86).color)
    const row = new Float32Array(reference.length)
    for (const r of [scale - 0.014, scale, Math.min(0.28, scale + 0.014)]) {
      for (const x of offsets) {
        for (const y of offsets) {
          const { values } = sample(i, r, x, y)
          for (let j = 0; j < reference.length; j++) {
            row[j] = Math.max(row[j], correlation(values, reference[j]))
          }
        }
      }
    }
    return row
  })
  const { boundary, first, last } = split(colors, threshold)
  let ids = assign(scores)
  if (photo && ids.includes(-1)) {
    // At the edges of a photo, lens distortion can shift a center by a
    // few pixels. Refine uncertain slots against only the unused artwork.
    const unused = reference.map((_, j) => j).filter((j) => !ids.includes(j))
    if (unused.length && unused.length < reference.length / 3) {
      for (let i = 0; i < count; i++) {
        if (ids[i] !== -1) continue
        for (const r of [scale - 0.023, scale, scale + 0.01]) {
          for (let x = -7; x <= 7; x++) {
            for (let y = -7; y <= 7; y++) {
              const { values } = sample(i, r, x * 0.011, y * 0.011)
              for (const j of unused) scores[i][j] = Math.max(scores[i][j], correlation(values, reference[j]))
            }
          }
        }
      }
      ids = assign(scores)
    }
  }
  const ambiguous = resolvePairs(ids, boundary)
  const matches: Match[] = ids.map((index, i) => {
    const score = scores[i][index] ?? 0
    let next = -1,
      alternative = 0
    for (let j = 0; j < reference.length; j++) {
      if (j === index || j === twin.get(index)) continue
      if (scores[i][j] > next) {
        next = scores[i][j]
        alternative = j
      }
    }
    if (index < 0) return { index, score, reason: 'Unrecognized item', alternative }
    const reason = ambiguous.has(i)
      ? 'Identical artwork'
      : score < 0.76 || score - next < 0.045
        ? 'Check artwork'
        : i >= first && i < last
          ? 'Check color'
          : ''
    return { index, score, reason, alternative: ambiguous.has(i) ? twin.get(index)! : alternative }
  })
  const quality = matches.reduce((sum, m) => sum + m.score, 0) / Math.min(count, reference.length)
  return { matches, boundary, quality, counter: grid.tilt ? null : readCounter(image, grid) }
}
export type Scan = ReturnType<typeof match>
