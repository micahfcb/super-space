import { CATEGORIES, type Build, type Category } from '../geom/types.ts'
import { CATEGORY_NAMES } from './facts.ts'
import { CategoryIcon, Icon } from './Icon.tsx'
import { useCentred } from './strip.ts'

interface Props {
  builds: Build[]
  active: Category | null
  onPick: (kind: Category | null) => void
  all?: boolean          // starts with an "All" chip
}

/** The kinds that have builds. The row scrolls, and its width always cuts one chip, as a hint. */
export function Chips({ builds, active, onPick, all = false }: Props) {
  const kinds: (Category | null)[] = CATEGORIES.filter((c) => builds.some((b) => b.category === c))
  if (all) kinds.unshift(null)
  const strip = useCentred<HTMLElement>(kinds.indexOf(active))
  return (
    <nav className="chips" aria-label="Kinds of builds" ref={strip}>
      {kinds.map((c) => (
        <button key={c ?? 'all'} className="chip" type="button" aria-pressed={c === active} onClick={() => { if (c !== active) onPick(c) }}>
          {c ? <><CategoryIcon category={c} />{CATEGORY_NAMES[c]}</> : <><Icon name="grid" />All</>}
        </button>
      ))}
    </nav>
  )
}
