import { useEffect, useRef } from 'react'
import { CATEGORIES, type Build } from '../geom/types.ts'
import type { Stage, ThemeId } from '../stage/types.ts'
import { prefersReducedMotion } from '../shell.js'
import { CATEGORY_NAMES, LEVEL_NAMES, facts, heightWords } from './facts.ts'
import { CategoryIcon, Icon } from './Icon.tsx'
import { Thumb } from './Thumb.tsx'

/** One to three small triangles, with the level in words. */
export function Level({ level, words = true }: { level: Build['level']; words?: boolean }) {
  return (
    <span className="level">
      <svg viewBox="0 0 40 12" role="img" aria-label={LEVEL_NAMES[level]}>
        {[0, 1, 2].map((i) => <path key={i} className={i < level ? 'on' : ''} d={`M${i * 14 + 6} 1l5.5 10h-11z`} />)}
      </svg>
      {words && <span aria-hidden="true">{LEVEL_NAMES[level]}</span>}
    </span>
  )
}

interface Props {
  builds: Build[]
  build: Build
  stage: Stage | null
  theme: ThemeId
  built: string[]
  started: boolean
  onPick: (build: Build) => void
  onStart: () => void
}

export function Explore({ builds, build, stage, theme, built, started, onPick, onStart }: Props) {
  const film = useRef<HTMLDivElement>(null)
  const seen = useRef(false)
  const at = builds.indexOf(build)
  const turn = (by: number) => onPick(builds[(at + by + builds.length) % builds.length])

  // Keep the current picture in view. scrollIntoView would also scroll the page, so move only the strip.
  useEffect(() => {
    const strip = film.current!, item = strip.children[at] as HTMLElement
    strip.scrollTo({
      left: item.offsetLeft - (strip.clientWidth - item.offsetWidth) / 2,
      top: item.offsetTop - (strip.clientHeight - item.offsetHeight) / 2,
      behavior: seen.current && !prefersReducedMotion() ? 'smooth' : 'instant',
    })
    seen.current = true
  }, [at])

  return (
    <div className="explore swap">
      <div className="name-row">
        <button className="round" type="button" aria-label="Build before this one" onClick={() => turn(-1)}><Icon name="prev" /></button>
        <h1 className="name" aria-live="polite">{build.name}</h1>
        <button className="round" type="button" aria-label="Next build" onClick={() => turn(1)}><Icon name="next" /></button>
      </div>
      <p className="facts">
        <Level level={build.level} />
        <span>{build.panels.length} tiles</span>
        <span>{heightWords(facts(build).size.h)}</span>
      </p>
      <p className="blurb">{build.blurb}</p>
      <nav className="chips" aria-label="Kinds of builds">
        {CATEGORIES.map((c) => {
          const first = builds.find((b) => b.category === c)
          return first && (
            <button key={c} className="chip" type="button" aria-pressed={build.category === c}
              onClick={() => build.category === c || onPick(first)}>
              <CategoryIcon category={c} />{CATEGORY_NAMES[c]}
            </button>
          )
        })}
      </nav>
      <div className="film" ref={film} data-scroll="">
        {builds.map((b) => (
          <button key={b.id} className="frame" type="button" aria-label={b.name} aria-current={b === build} onClick={() => onPick(b)}>
            <Thumb build={b} stage={stage} theme={theme} />
            {built.includes(b.id) && <span className="badge"><Icon name="star" /></span>}
          </button>
        ))}
      </div>
      <button className="btn-primary" type="button" onClick={onStart}>{started ? 'Keep building' : 'Build it'}</button>
    </div>
  )
}
