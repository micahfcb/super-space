// Pictures of the real tiles: felt face, ribbed coloured edging, and a cap on each corner.
// The colours come from --felt, --edge and --cap, which follow [data-theme].
import type { Shape } from '../geom/types.ts'

type P = [number, number]
const H = Math.sqrt(3) / 2

// Corners in a 48 x 48 box. The squares are drawn a little larger than true scale, so they stay readable.
const CORNERS: Record<Shape, P[]> = {
  square: [[8, 8], [40, 8], [40, 40], [8, 40]],
  window: [[8, 8], [40, 8], [40, 40], [8, 40]],
  triangle: [[24, 7], [43, 7 + 38 * H], [5, 7 + 38 * H]],
  trapezoid: [[1, 24 + 11.5 * H], [12.5, 24 - 11.5 * H], [35.5, 24 - 11.5 * H], [47, 24 + 11.5 * H]],
  rectangle: [[1, 12.5], [47, 12.5], [47, 35.5], [1, 35.5]],
  door: [[12.5, 1], [35.5, 1], [35.5, 47], [12.5, 47]],
}
const HOLES: Partial<Record<Shape, { x: number; y: number; width: number; height: number }>> = {
  window: { x: 14, y: 14.5, width: 20, height: 19 },
  door: { x: 17.5, y: 6.5, width: 13, height: 35 },
}

const toward = (a: P, b: P, d: number): P => {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  return [a[0] + ((b[0] - a[0]) * d) / len, a[1] + ((b[1] - a[1]) * d) / len]
}
const pts = (list: P[]) => list.map((p) => p.map((n) => n.toFixed(2)).join()).join(' ')

export const tileOutline = (shape: Shape) => pts(CORNERS[shape])

/** Strips are drawn thick inside the clipped outline, so every corner angle comes out right. */
export function Tile({ shape, standing = false }: { shape: Shape; standing?: boolean }) {
  const c = CORNERS[shape]
  const drop = standing ? Math.max(...c.map((p) => p[1])) - 47 : 0 // all shapes on one baseline
  const hole = HOLES[shape]
  return (
    <svg className="tile" viewBox={`0 ${drop} 48 48`} aria-hidden="true">
      <clipPath id={`tile-${shape}`}><polygon points={pts(c)} /></clipPath>
      <g clipPath={`url(#tile-${shape})`}>
        <polygon points={pts(c)} fill="var(--felt)" />
        <polygon points={pts(c)} fill="url(#felt)" />
        <polygon points={pts(c)} fill="none" stroke="var(--edge)" strokeWidth="7.5" />
        <polygon points={pts(c)} fill="none" stroke="var(--cap)" strokeWidth="7.5" strokeDasharray=".5 .9" opacity=".4" />
        {c.map((p, i) => {
          const a = c[(i + 1) % c.length], b = c[(i + c.length - 1) % c.length]
          const blunt = (a[0] - p[0]) * (b[0] - p[0]) + (a[1] - p[1]) * (b[1] - p[1]) < -1
          const cap = [toward(p, a, blunt ? 5 : 7.5), toward(p, b, blunt ? 5 : 7.5)]
          return <polygon key={i} points={pts([p, ...cap])} fill="var(--cap)" stroke="var(--felt)" strokeWidth=".6" />
        })}
      </g>
      {hole && <rect {...hole} rx="3" fill="var(--hole)" stroke="var(--felt-dark)" strokeWidth=".8" />}
    </svg>
  )
}

/** The felt fibres, defined once for every tile picture. */
export function TileDefs() {
  return (
    <svg className="defs" aria-hidden="true">
      <pattern id="felt" width="7" height="7" patternUnits="userSpaceOnUse">
        <path d="M0 1l2 .6M4 .5l1.6 1M2.5 3.2l1.8-.7M5.5 4l1.4.8M.6 5.4l1.5-.6M3.6 6.2l1.7-.3" stroke="var(--felt-dark)" strokeWidth=".35" />
        <path d="M2.6 1.6l1.4-.4M5.6 2.4l1.2.5M.4 3.4l1.4.4M4.4 4.9l1.2-.6M1.8 6.6l1.3-.2" stroke="var(--felt-light)" strokeWidth=".35" />
      </pattern>
    </svg>
  )
}
