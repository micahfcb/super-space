import type { CSSProperties } from 'react'
import { SHAPES, type Build } from '../geom/types.ts'
import { SHAPE_NAMES, stepText } from '../geom/words.ts'
import { stepHold, tileWords } from './facts.ts'
import { Icon, type IconName } from './Icon.tsx'
import { countTiles } from './inventory.ts'
import { Tile } from './Tile.tsx'

interface Props {
  build: Build
  step: number          // tiles placed: 0 shows what to gather
  done: boolean
  landed: boolean       // the last tile's flight is over
  playing: boolean
  stars: number
  onMove: (by: 1 | -1) => void
  onScrub: (step: number) => void
  onPlay: () => void
  onSay: () => void
  onReplay: () => void
  onFinish: () => void
  onAgain: () => void
  onNextBuild: () => void
}

/** Every step uses the same regions: status, step, bar, controls. Only their content changes. */
export function Guide(p: Props) {
  const { build, step, done } = p
  const total = build.panels.length
  const last = step === total
  const counts = countTiles(build)
  const kinds = SHAPES.filter((s) => counts[s])
  const shape = step > 0 ? build.panels[step - 1].shape : undefined
  const stands = step > 0 && !done ? stepHold(build, step) : undefined
  const hold = stands === 'hold'

  const status: [IconName, string] = done ? ['star', 'You built it!']
    : step === 0 ? ['grid', `Get these ${total} tiles`]
    : hold ? ['hand', 'Hold it! Grab a helper.']
    : stands === 'wobbly' ? ['hand', 'Gentle hands. It wobbles.']
    : ['check', 'It stands on its own.']

  return (
    <div className="guide swap">
      <div className="status-row">
        <p className={`status ${hold ? 'hold' : ''} ${done ? 'won' : ''}`} aria-live="polite">{!done && <Icon name={status[0]} />}{status[1]}</p>
        <button className="round" type="button" aria-label="Read it to me" onClick={p.onSay}><Icon name="sound" /></button>
      </div>

      {done ? (
        <div className="step finish">
          <span className="big-star"><Icon name="star" /></span>
          <p className="sentence">{build.tip ?? build.blurb}</p>
        </div>
      ) : !shape ? (
        <div className="step gather">
          <ul className={kinds.length > 3 ? 'many' : ''}>
            {kinds.map((s) => (
              <li key={s} aria-label={tileWords(s, counts[s])}><Tile shape={s} standing /><span aria-hidden="true">{counts[s]}</span></li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="step">
          <button className="pick" type="button" aria-label={`Show me again: ${SHAPE_NAMES[shape]}`} onClick={p.onReplay}>
            <Tile shape={shape} />
            <span className="badge"><Icon name="again" /></span>
          </button>
          <p className="sentence" aria-live="polite">{stepText(build, step - 1)}</p>
        </div>
      )}

      {done ? <p className="tally">{p.stars === 1 ? 'Your first star!' : p.stars ? `${p.stars} stars so far` : ''}</p> : (
        <input className="scrub" type="range" min={0} max={total} step={1} value={step} aria-label="Step"
          aria-valuetext={step ? `Step ${step} of ${total}` : 'Get the tiles'}
          style={{ '--at': step / total } as CSSProperties}
          onChange={(e) => p.onScrub(Number(e.target.value))} />
      )}

      {done ? (
        <div className="controls">
          <button className="round" type="button" aria-label="Build it again" onClick={p.onAgain}><Icon name="again" /></button>
          <button className="btn-primary" type="button" onClick={p.onNextBuild}>Next build<Icon name="next" /></button>
        </div>
      ) : (
        <div className="controls">
          <button className="round" type="button" aria-label="Step back" disabled={step === 0} onClick={() => p.onMove(-1)}><Icon name="prev" /></button>
          <button className="round" type="button" aria-label={p.playing ? 'Pause' : 'Play all steps'} onClick={p.onPlay}><Icon name={p.playing ? 'pause' : 'play'} /></button>
          {last
            ? <button className="btn-primary" type="button" disabled={!p.landed} onClick={p.onFinish}>I built it!</button>
            : <button className="btn-primary" type="button" onClick={() => p.onMove(1)}>{step ? 'Next' : 'Start'}<Icon name="next" /></button>}
        </div>
      )}
    </div>
  )
}
