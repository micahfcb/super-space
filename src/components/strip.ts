import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../shell.js'

/** Keeps item number `at` in the middle of a scrolling strip, also after a turn of the screen. scrollIntoView would also move the page. */
export function useCentred<T extends HTMLElement>(at: number) {
  const strip = useRef<T>(null)
  const seen = useRef(false)
  useEffect(() => {
    const box = strip.current!
    const centre = (behavior: ScrollBehavior) => {
      const item = box.children[at] as HTMLElement | undefined
      if (item) box.scrollTo({
        left: item.offsetLeft - (box.clientWidth - item.offsetWidth) / 2,
        top: item.offsetTop - (box.clientHeight - item.offsetHeight) / 2,
        behavior,
      })
    }
    centre(seen.current && !prefersReducedMotion() ? 'smooth' : 'instant')
    seen.current = true
    let size = `${box.clientWidth}x${box.clientHeight}`
    const watch = new ResizeObserver(() => {
      const now = `${box.clientWidth}x${box.clientHeight}`
      if (now !== size) { size = now; centre('instant') }
    })
    watch.observe(box)
    return () => watch.disconnect()
  }, [at])
  return strip
}
