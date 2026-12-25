import type { CSSProperties } from 'react'
import { SHAPES } from '../geom/types.ts'
import { tileOutline } from './Tile.tsx'

const COLOURS = ['var(--tangerine)', 'var(--aqua)', 'var(--sunshine)', 'var(--paper)']

// A fixed fan of pieces, so every finish looks equally good.
const PIECES = Array.from({ length: 30 }, (_, i) => {
  const angle = -Math.PI * (0.08 + (0.84 * ((i * 11) % 30)) / 29)
  const reach = 34 + ((i * 7) % 5) * 9
  return {
    shape: SHAPES[i % SHAPES.length],
    style: {
      '--x': `${Math.cos(angle) * reach}vmin`, '--y': `${Math.sin(angle) * reach}vmin`,
      '--turn': `${(i % 2 ? 1 : -1) * (200 + ((i * 53) % 300))}deg`,
      fill: COLOURS[i % COLOURS.length], animationDelay: `${(i % 4) * 25}ms`,
    } as CSSProperties,
  }
})

/** One burst of tile shapes. It sits over the stage and never catches a tap. */
export function Burst({ onEnd }: { onEnd: () => void }) {
  return (
    <div className="burst" aria-hidden="true">
      {PIECES.map((p, i) => (
        <svg key={i} viewBox="0 0 48 48" style={p.style} onAnimationEnd={i === PIECES.length - 1 ? onEnd : undefined}>
          <polygon points={tileOutline(p.shape)} />
        </svg>
      ))}
    </div>
  )
}
