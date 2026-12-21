import { detectGrid, type Grid } from './grid'
import { match } from './match'
import { enlarge } from './images'

export type Request = {
  full: ImageData
  small: ImageData
  atlas: ImageData
  local: (ImageData | null)[]
  photo: boolean
  grid?: Grid
  size?: number
}

self.onmessage = ({ data }: MessageEvent<Request>) => {
  const { full, small, atlas, grid } = data
  try {
    let fit: Grid
    if (grid && (!grid.tilt || data.size)) {
      fit = grid
    } else {
      const auto = detectGrid(small, data.photo, grid && enlarge(grid, full, small))
      if (!auto) throw new Error('No complete grid found. Set the corners below.')
      fit = enlarge(auto, small, full)
    }
    const result = match(full, atlas, fit, data.local, data.size, data.photo)
    if (result.quality < 0.59) throw new Error('The icons were unclear. Check the grid alignment.')
    self.postMessage({ grid: fit, result })
  } catch (error) {
    self.postMessage({ error: (error as Error).message })
  }
}
