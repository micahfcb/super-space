import { useEffect, useRef, useState } from 'react'
import { THEMES, type ThemeId } from '../stage/types.ts'
import { showBuildLabel } from '../shell.js'
import { setAudio, soundOn, voiceOn, type Saved } from '../state.ts'
import { Icon } from './Icon.tsx'
import { Tile } from './Tile.tsx'

const THEME_NAMES: Record<ThemeId, string> = {
  charcoal: 'Grey', teal: 'Teal', blue: 'Blue', orange: 'Orange', pine: 'Pine', sand: 'Sand',
}
const CHOICES = [...THEMES].sort((a, b) => Number(b === 'charcoal') - Number(a === 'charcoal'))

interface Props {
  saved: Saved
  update: (change: (s: Saved) => Saved) => void
  onClose: () => void
}

export function Settings({ saved, update, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [undo, setUndo] = useState<string[] | null>(null)
  useEffect(() => {
    dialog.current!.showModal()
    showBuildLabel()
  }, [])
  const count = saved.built.length

  return (
    <dialog className="sheet" ref={dialog} aria-labelledby="settings-title" onClose={onClose}
      onClick={(e) => { if (e.target === dialog.current) dialog.current.close() }}>
      <div className="sheet-body">
        <header>
          <h2 className="name" id="settings-title">Settings</h2>
          <button className="round" type="button" aria-label="Close" onClick={() => dialog.current!.close()}><Icon name="close" /></button>
        </header>
        <div className="sheet-scroll">
          <fieldset className="colours">
            <legend>Our tile colour</legend>
            {CHOICES.map((t) => (
              <label key={t} data-theme={t}>
                <input type="radio" name="theme" checked={saved.theme === t} onChange={() => update((s) => ({ ...s, theme: t }))} />
                <Tile shape="square" />{THEME_NAMES[t]}
              </label>
            ))}
          </fieldset>
          <label className="toggle">Sounds
            <input type="checkbox" role="switch" checked={soundOn(saved)} onChange={(e) => update((s) => setAudio(s, { sound: e.target.checked }))} />
          </label>
          <label className="toggle">Read steps aloud
            <input type="checkbox" role="switch" checked={voiceOn(saved)} onChange={(e) => update((s) => setAudio(s, { voice: e.target.checked }))} />
          </label>
          <div className="toggle">
            <span>{count === 1 ? '1 star' : `${count} stars`}</span>
            {undo
              ? <button className="btn" type="button" onClick={() => { update((s) => ({ ...s, built: undo })); setUndo(null) }}>Undo</button>
              : <button className="btn" type="button" disabled={!count} onClick={() => { setUndo(saved.built); update((s) => ({ ...s, built: [] })) }}>Start stars over</button>}
          </div>
          <p className="note">Unofficial fan site, not made by Superspace. A grown-up should help with tall builds. Never climb, sit or stand on a build.</p>
          <p className="note" data-build-label="" />
        </div>
      </div>
    </dialog>
  )
}
