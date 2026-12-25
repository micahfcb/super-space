import type { Build } from '../geom/types.ts'
import type { Stage, ThemeId } from '../stage/types.ts'
import { Chips } from './Chips.tsx'
import { LEVEL_NAMES, facts, heightWords, needsGentleHands } from './facts.ts'
import { Icon } from './Icon.tsx'
import { useCentred } from './strip.ts'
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
  const at = builds.indexOf(build)
  const film = useCentred<HTMLDivElement>(at)
  const gentle = needsGentleHands(build)
  const turn = (by: number) => onPick(builds[(at + by + builds.length) % builds.length])

  return (
    <div className="explore swap">
      <div className="name-row">
        <button className="round" type="button" aria-label="Build before this one" onClick={() => turn(-1)}><Icon name="prev" /></button>
        <h1 className="name" aria-live="polite">{build.name}</h1>
        <button className="round" type="button" aria-label="Next build" onClick={() => turn(1)}><Icon name="next" /></button>
      </div>
      <p className={gentle ? 'facts gentle' : 'facts'}>
        <Level level={build.level} />
        <span>{build.panels.length} tiles</span>
        <span>{heightWords(facts(build).size.h)}</span>
        {gentle && <span className="hands"><Icon name="hand" />Gentle hands</span>}
      </p>
      <p className="blurb">{build.blurb}</p>
      <Chips builds={builds} active={build.category} onPick={(c) => onPick(builds.find((b) => b.category === c)!)} />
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
