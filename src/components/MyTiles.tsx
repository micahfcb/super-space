import { SHAPES, type Build } from '../geom/types.ts'
import { SHAPE_NAMES } from '../geom/words.ts'
import type { Saved } from '../state.ts'
import { Icon } from './Icon.tsx'
import { MOST, SETS, SET_IDS, ownedTiles, possibleBuilds, totalTiles, type Owned } from './inventory.ts'
import { Sheet } from './Sheet.tsx'
import { Tile } from './Tile.tsx'

function Stepper({ name, value, onChange }: { name: string; value: number; onChange: (n: number) => void }) {
  return (
    <span className="stepper" role="group" aria-label={name}>
      <button className="round" type="button" aria-label={`One less: ${name}`} disabled={value === 0} onClick={() => onChange(value - 1)}><Icon name="minus" /></button>
      <output aria-live="polite">{value}</output>
      <button className="round" type="button" aria-label={`One more: ${name}`} disabled={value === MOST} onClick={() => onChange(value + 1)}><Icon name="plus" /></button>
    </span>
  )
}

interface Props {
  builds: Build[]
  owned: Owned
  update: (change: (s: Saved) => Saved) => void
  onClose: () => void
}

export function MyTiles({ builds, owned, update, onClose }: Props) {
  const have = ownedTiles(owned)
  const change = (part: Partial<Owned>) => update((s) => ({ ...s, owned: { ...s.owned, ...part } }))
  return (
    <Sheet title="My tiles" onClose={onClose} foot={
      <p className="total" aria-live="polite">
        <strong>{totalTiles(have)} tiles</strong>
        <span>You can build {possibleBuilds(builds, have).length} of {builds.length}</span>
      </p>
    }>
      <h3 className="group">Our sets</h3>
      {SET_IDS.map((id) => {
        const n = owned.sets[id], set = SETS[id]
        const put = (to: number) => change({ sets: { ...owned.sets, [id]: to } })
        return (
          <div className="own" key={id} data-on={n > 0}>
            <button className="own-name" type="button" aria-pressed={n > 0} onClick={() => put(n ? 0 : 1)}>
              <span className="tick">{n > 0 && <Icon name="check" />}</span>
              <span>{set.name}<small>{totalTiles(set.tiles)} tiles</small></span>
            </button>
            <Stepper name={set.name} value={n} onChange={put} />
          </div>
        )
      })}
      <h3 className="group">Extra tiles</h3>
      {SHAPES.map((s) => (
        <div className="own" key={s}>
          <span className="own-name"><Tile shape={s} /><span className="own-shape">{SHAPE_NAMES[s]}</span></span>
          <Stepper name={SHAPE_NAMES[s]} value={owned.extras[s]} onChange={(n) => change({ extras: { ...owned.extras, [s]: n } })} />
        </div>
      ))}
    </Sheet>
  )
}
