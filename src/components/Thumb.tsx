import { useEffect, useRef, useState } from 'react'
import type { Build } from '../geom/types.ts'
import type { Stage, ThemeId } from '../stage/types.ts'
import { tileOutline } from './Tile.tsx'

/** A 3D picture of a build. It asks the stage for the picture only when it is close to the screen. */
export function Thumb({ build, stage, theme }: { build: Build; stage: Stage | null; theme: ThemeId }) {
  const box = useRef<HTMLSpanElement>(null)
  const [near, setNear] = useState(false)
  const [src, setSrc] = useState('')

  useEffect(() => {
    const el = box.current!
    const watch = new IntersectionObserver(([e]) => setNear(e.isIntersecting), {
      root: el.closest('[data-scroll]'), rootMargin: '150px',
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  useEffect(() => {
    if (!near || !stage) return
    let live = true
    stage.thumbnail(build).then((url) => { if (live && url) setSrc(url) }, () => {})
    return () => { live = false }
  }, [near, stage, theme, build])

  return (
    <span className="thumb" ref={box}>
      {src
        ? <img src={src} alt="" width="160" height="160" draggable={false} />
        : <svg viewBox="0 0 48 48" aria-hidden="true"><polygon points={tileOutline(build.panels.at(-1)!.shape)} /></svg>}
    </span>
  )
}
