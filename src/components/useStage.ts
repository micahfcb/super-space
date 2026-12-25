import { useEffect, useRef, useState, type RefObject } from 'react'
import type { Stage, ThemeId } from '../stage/types.ts'
import { prefersReducedMotion } from '../shell.js'

export type StageStatus = 'loading' | 'ready' | 'no-3d' | 'failed'

function has3D(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch { return false }
}

/** Loads the 3D code as its own chunk and makes one stage that lives as long as the app. */
export function useStage(host: RefObject<HTMLDivElement | null>, theme: ThemeId, onSnap: () => void) {
  const [stage, setStage] = useState<Stage | null>(null)
  const [status, setStatus] = useState<StageStatus>('loading')
  const latest = useRef({ theme, onSnap })
  latest.current = { theme, onSnap }

  useEffect(() => {
    if (!has3D()) { setStatus('no-3d'); return }
    let gone = false
    let made: Stage | undefined
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    import('../stage/index.ts').then(({ createStage }) => {
      if (gone) return
      host.current!.append(canvas)
      made = createStage(canvas, {
        theme: latest.current.theme,
        reducedMotion: prefersReducedMotion(),
        onSnap: () => latest.current.onSnap(),
      })
      setStage(made)
      setStatus('ready')
    }).catch((e) => { console.error(e); if (!gone) setStatus('failed') })
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const onMotion = () => made?.setReducedMotion(motion.matches)
    motion.addEventListener('change', onMotion)
    return () => {
      gone = true
      motion.removeEventListener('change', onMotion)
      made?.dispose()
      canvas.remove()
      setStage(null)
    }
  }, [host])

  useEffect(() => { stage?.setTheme(theme) }, [stage, theme])
  return { stage, status }
}

/** Tells the stage which part of the canvas is free, on every size change. */
export function useInsets(stage: Stage | null, app: RefObject<HTMLElement | null>, bar: RefObject<HTMLElement | null>, panel: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!stage) return
    let last = ''
    const measure = () => {
      const a = app.current!.getBoundingClientRect(), p = panel.current!.getBoundingClientRect()
      const beside = p.left - a.left > 1
      const insets = {
        top: Math.round(bar.current!.getBoundingClientRect().bottom - a.top),
        right: beside ? Math.round(a.right - p.left) : 0,
        bottom: beside ? 0 : Math.round(a.bottom - p.top),
        left: 0,
      }
      const key = JSON.stringify(insets)
      if (key !== last) { last = key; stage.setInsets(insets) }
    }
    measure()
    const watch = new ResizeObserver(measure)
    for (const el of [app, bar, panel]) watch.observe(el.current!)
    return () => watch.disconnect()
  }, [stage, app, bar, panel])
}

/** Keeps the screen on while `on` is true. The browser drops the lock when the page is hidden, so ask again. */
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on) return
    let lock: WakeLockSentinel | undefined
    let gone = false
    const ask = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const got = await navigator.wakeLock?.request('screen')
        if (gone) void got?.release()
        else lock = got
      } catch { /* not allowed, for example on low battery */ }
    }
    void ask()
    document.addEventListener('visibilitychange', ask)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', ask)
      void lock?.release().catch(() => {})
    }
  }, [on])
}
