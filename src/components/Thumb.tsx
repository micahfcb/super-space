import { memo, useEffect, useRef, useState } from 'react'
import type { Build } from '../geom/types.ts'
import type { Stage, ThemeId } from '../stage/types.ts'
import { tileOutline } from './Tile.tsx'

/** A 3D picture of a build. It asks the stage for the picture only when it is close to the screen. */
export const Thumb = memo(function Thumb({ build, stage, theme }: { build: Build; stage: Stage | null; theme: ThemeId }) {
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
    // A fast scroll passes many builds. Ask only for the ones that stay.
    const timer = setTimeout(() => {
      stage.thumbnail(build).then((url) => { if (live && url) setSrc(url) }, () => {})
    }, 120)
    return () => { live = false; clearTimeout(timer) }
  }, [near, stage, theme, build])

  return (
    <span className="thumb" ref={box}>
      {src
        ? <img src={src} alt="" width="160" height="160" decoding="async" draggable={false} />
        : <svg viewBox="0 0 48 48" aria-hidden="true"><polygon points={tileOutline(build.panels.at(-1)!.shape)} /></svg>}
    </span>
  )
})
