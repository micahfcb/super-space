import { useEffect, useMemo, useRef, useState } from 'react'
import { CATEGORIES, type Build, type Category } from '../geom/types.ts'
import type { Stage, ThemeId } from '../stage/types.ts'
import { CATEGORY_NAMES } from './facts.ts'
import { Level } from './Explore.tsx'
import { CategoryIcon, Icon } from './Icon.tsx'
import { Thumb } from './Thumb.tsx'

interface Props {
  builds: Build[]
  current: Build
  stage: Stage | null
  theme: ThemeId
  built: string[]
  onPick: (build: Build) => void
  onClose: () => void
}

export function AllBuilds({ builds, current, stage, theme, built, onPick, onClose }: Props) {
  const [kind, setKind] = useState<Category | null>(null)
  const list = useRef<HTMLUListElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const shown = useMemo(() => builds.filter((b) => !kind || b.category === kind).sort((a, b) => a.level - b.level), [builds, kind])

  useEffect(() => {
    close.current!.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])
  useEffect(() => { list.current!.scrollTo({ top: 0 }) }, [kind])

  return (
    <main className="all">
      <header className="all-bar">
        <h1 className="name">All builds</h1>
        <button className="round" type="button" aria-label="Close" ref={close} onClick={onClose}><Icon name="close" /></button>
      </header>
      <nav className="chips" aria-label="Kinds of builds">
        <button className="chip" type="button" aria-pressed={!kind} onClick={() => setKind(null)}><Icon name="grid" />All</button>
        {CATEGORIES.filter((c) => builds.some((b) => b.category === c)).map((c) => (
          <button key={c} className="chip" type="button" aria-pressed={kind === c} onClick={() => setKind(c)}>
            <CategoryIcon category={c} />{CATEGORY_NAMES[c]}
          </button>
        ))}
      </nav>
      <ul className="shelf" ref={list} data-scroll="">
        {shown.map((b) => (
          <li key={b.id}>
            <button className="item" type="button" aria-current={b === current} onClick={() => onPick(b)}>
              <Thumb build={b} stage={stage} theme={theme} />
              {built.includes(b.id) && <span className="badge"><Icon name="star" /></span>}
              <span className="item-name">{b.name}</span>
              <Level level={b.level} words={false} />
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
