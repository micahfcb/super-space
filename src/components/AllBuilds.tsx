import { useEffect, useMemo, useRef, useState } from 'react'
import { SHAPES, type Build, type Category, type Counts } from '../geom/types.ts'
import type { Stage, ThemeId } from '../stage/types.ts'
import { Chips } from './Chips.tsx'
import { Level } from './Explore.tsx'
import { Icon } from './Icon.tsx'
import { missingTiles, needWords, possibleBuilds, shapeWords, totalTiles } from './inventory.ts'
import { Thumb } from './Thumb.tsx'
import { Tile } from './Tile.tsx'

interface Props {
  builds: Build[]
  current: Build
  stage: Stage | null
  theme: ThemeId
  built: string[]
  tiles: Counts
  onPick: (build: Build) => void
  onTiles: () => void
  onClose: () => void
}

export function AllBuilds({ builds, current, stage, theme, built, tiles, onPick, onTiles, onClose }: Props) {
  const [kind, setKind] = useState<Category | null>(null)
  const [asked, setAsked] = useState('')           // the locked build that shows what is missing
  const list = useRef<HTMLUListElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const fits = useMemo(() => new Set(possibleBuilds(builds, tiles)), [builds, tiles])
  const shown = useMemo(() => builds.filter((b) => !kind || b.category === kind)
    .sort((a, b) => Number(fits.has(b)) - Number(fits.has(a)) || a.level - b.level), [builds, kind, fits])

  useEffect(() => { close.current!.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    // An open sheet closes first.
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) onClose() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])
  useEffect(() => { list.current!.scrollTo({ top: 0 }); setAsked('') }, [kind, fits])

  return (
    <main className="all">
      <header className="all-bar">
        <h1 className="name">All builds</h1>
        <button className="round pill" type="button" onClick={onTiles}><Tile shape="square" />My tiles: {totalTiles(tiles)}</button>
        <button className="round" type="button" aria-label="Close" ref={close} onClick={onClose}><Icon name="close" /></button>
      </header>
      <Chips builds={builds} active={kind} onPick={setKind} all />
      <ul className="shelf" ref={list} data-scroll="">
        {shown.map((b) => {
          const locked = !fits.has(b), open = locked && asked === b.id
          return (
            <li key={b.id}>
              <button className={`item ${locked ? 'locked' : ''}`} type="button" aria-current={b === current} inert={open}
                aria-label={locked ? `${b.name}, locked` : undefined} onClick={() => (locked ? setAsked(b.id) : onPick(b))}>
                <Thumb build={b} stage={stage} theme={theme} />
                {locked && <span className="badge lock"><Icon name="lock" /></span>}
                {built.includes(b.id) && <span className="badge"><Icon name="star" /></span>}
                <span className="item-name">{b.name}</span>
                <Level level={b.level} words={false} />
              </button>
              {open && <Need build={b} tiles={tiles} onSee={() => onPick(b)} />}
            </li>
          )
        })}
      </ul>
    </main>
  )
}

/** Lies over its item, at the same size, so nothing around it moves. */
function Need({ build, tiles, onSee }: { build: Build; tiles: Counts; onSee: () => void }) {
  const missing = missingTiles(build, tiles)
  return (
    <div className="need" role="status">
      <ul>
        {SHAPES.filter((s) => missing[s]).map((s) => (
          <li key={s} aria-label={`${missing[s]} more ${shapeWords(s, missing[s]!)}`}><Tile shape={s} standing /><span aria-hidden="true">{missing[s]}</span></li>
        ))}
      </ul>
      <p>{needWords(missing)}</p>
      <button className="btn" type="button" autoFocus onClick={onSee}>See it in 3D</button>
    </div>
  )
}
