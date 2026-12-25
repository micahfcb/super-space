import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BUILDS as ALL } from './builds/index.ts'
import type { Build } from './geom/types.ts'
import { stepText } from './geom/words.ts'
import { clack, fanfare, say, stopVoice, unlockAudio } from './sound.ts'
import { finish, parseRoute, routeHash, saveStep, soundOn, store, toggleMute, voiceOn, type Route, type Saved } from './state.ts'
import { AllBuilds } from './components/AllBuilds.tsx'
import { Burst } from './components/Burst.tsx'
import { Explore } from './components/Explore.tsx'
import { facts, gatherWords, inOrder } from './components/facts.ts'
import { Guide } from './components/Guide.tsx'
import { Icon } from './components/Icon.tsx'
import { ownedTiles } from './components/inventory.ts'
import { MyTiles } from './components/MyTiles.tsx'
import { Settings } from './components/Settings.tsx'
import { TileDefs } from './components/Tile.tsx'
import { useInsets, useStage, useWakeLock } from './components/useStage.ts'

const BUILDS = inOrder(ALL)
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))
/** A stage call that fails or never answers must not stop the guide. */
const settle = (p: Promise<void>) => Promise.race([p.catch(() => {}), wait(8000)])

export function App() {
  const [saved, setSaved] = useState(() => store.load() as Saved)
  const [route, setRoute] = useState(() => parseRoute(location.hash, BUILDS, saved))
  const [playing, setPlaying] = useState(false)
  const [landed, setLanded] = useState(true)
  const [settled, setSettled] = useState(false)   // the first picture is up: thumbnails may start
  const [sheet, setSheet] = useState<'settings' | 'tiles' | null>(null)
  const [burst, setBurst] = useState(false)

  // The newest values, for taps that come faster than renders.
  const now = useRef({ saved, route })
  const cut = useRef(false)                       // the next stage call skips its animation
  const changedAt = useRef(-1000)                 // when the screen last changed
  const app = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLElement>(null), panel = useRef<HTMLElement>(null)

  const update = useCallback((change: (s: Saved) => Saved) => {
    const next = change(now.current.saved)
    now.current.saved = next
    setSaved(next)
    store.save(next)
  }, [])

  const show = useCallback((next: Route, instant = false) => {
    const from = now.current.route
    if (from.screen !== next.screen || (from.screen === 'guide' && next.screen === 'guide' && from.done !== next.done)) {
      changedAt.current = performance.now()
      setPlaying(false)
    }
    now.current.route = next
    cut.current = instant
    setRoute(next)
    update((s) => ({
      ...(next.screen === 'guide' && !next.done ? saveStep(s, next.id, next.step) : s),
      build: next.id, guiding: next.screen === 'guide' && !next.done,
    }))
  }, [update])

  const go = useCallback((next: Route, how: 'push' | 'replace' = 'replace', instant = false) => {
    show(next, instant)
    try { history[how === 'push' ? 'pushState' : 'replaceState'](null, '', routeHash(next)) } catch { /* Safari limits fast changes; the save has the place */ }
  }, [show])

  useEffect(() => {
    go(now.current.route)
    const onHash = () => {
      const next = parseRoute(location.hash, BUILDS, now.current.saved)
      if (routeHash(next) !== routeHash(now.current.route)) show(next, true)
    }
    addEventListener('popstate', onHash)
    addEventListener('hashchange', onHash)
    addEventListener('click', unlockAudio, true)
    return () => {
      removeEventListener('popstate', onHash)
      removeEventListener('hashchange', onHash)
      removeEventListener('click', unlockAudio, true)
    }
  }, [go, show])

  const build = BUILDS.find((b) => b.id === route.id)!
  const guide = route.screen === 'guide' ? route : null
  const placed = guide ? guide.step : -1
  const done = !!guide?.done
  const total = build.panels.length
  const voice = voiceOn(saved)

  // ---------- Stage ----------
  const { stage, status } = useStage(host, saved.theme, () => { if (soundOn(now.current.saved)) clack() })
  useInsets(stage, app, bar, panel)
  const firstOn = useRef(stage)
  const flight = useRef<Promise<void>>(Promise.resolve())
  useEffect(() => {
    if (!stage) return
    const instant = cut.current || firstOn.current !== stage
    firstOn.current = stage
    cut.current = false
    let live = true
    setLanded(false)
    flight.current = settle(placed < 0 ? stage.show(build, { instant }) : stage.guide(build, placed, { instant }))
    void flight.current.then(() => { if (live) { setLanded(true); setSettled(true) } })
    return () => { live = false }
  }, [stage, build, placed])

  // ---------- Voice ----------
  const words = done ? `You built it! ${build.tip ?? build.blurb}`
    : placed === 0 ? gatherWords(build)
    : placed > 0 ? `${stepText(build, placed - 1)}${facts(build).steady[placed - 1] ? '' : ' Hold it! Grab a helper.'}`
    : ''
  const said = useRef<Promise<void>>(Promise.resolve())
  useEffect(() => {
    said.current = Promise.resolve()
    if (!words || !voice) return
    if (!done) { said.current = say(words); return stopVoice }
    const timer = setTimeout(() => void say(words), 1200) // after the fanfare
    return () => { clearTimeout(timer); stopVoice() }
  }, [words, voice, done, placed])

  // ---------- Play: like a video, one step after the other ----------
  const goStep = (step: number, scrub = false) => {
    const r = now.current.route
    if (r.screen !== 'guide' || r.done) return
    const n = BUILDS.find((b) => b.id === r.id)!.panels.length
    const to = Math.min(Math.max(step, 0), n)
    if (to !== r.step) go({ ...r, step: to }, 'replace', scrub)
  }
  const pressedPlay = useRef(false)
  useEffect(() => {
    if (!playing) return
    if (placed >= total) { setPlaying(false); return }
    let live = true
    const pause = pressedPlay.current ? 150 : 900
    pressedPlay.current = false
    void Promise.all([flight.current, said.current, wait(pause)]).then(() => { if (live) goStep(placed + 1) })
    return () => { live = false }
  }, [playing, placed, total])

  const togglePlay = () => {
    stopVoice()
    if (playing) { setPlaying(false); return }
    pressedPlay.current = true
    if (placed >= total) goStep(0, true)
    setPlaying(true)
  }

  useEffect(() => {
    const onHide = () => { if (document.hidden) { setPlaying(false); stopVoice() } }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])
  useWakeLock(!!guide)

  // ---------- Taps ----------
  /** The main button stays in one place on every screen, so the second half of a double tap is dropped. */
  const fresh = () => performance.now() - changedAt.current < 400
  const start = () => { if (!fresh()) go({ screen: 'guide', id: build.id, step: Math.min(saved.steps[build.id] ?? 0, total), done: false }, 'push') }
  const explore = (b: Build) => go({ screen: 'explore', id: b.id })
  const closeAll = useCallback(() => go({ screen: 'explore', id: now.current.route.id }), [go])
  const complete = () => {
    if (fresh()) return
    update((s) => finish(s, build.id))
    go({ screen: 'guide', id: build.id, step: total, done: true })
    setBurst(true)
    if (soundOn(now.current.saved)) fanfare()
  }

  const tiles = useMemo(() => ownedTiles(saved.owned), [saved.owned])
  const covered = route.screen === 'all'
  const quiet = !voice && !soundOn(saved)
  return (
    <div className="app" ref={app} data-theme={saved.theme}>
      <TileDefs />
      <div className="stage" ref={host} role="img" aria-label={`${build.name} in 3D`} />
      <div className="stage-note" data-status={status}>
        {status === 'loading' && <><span className="loader"><i /><i /><i /></span><p>Getting the tiles</p></>}
        {status === 'no-3d' && <p>This browser cannot show 3D. The steps below still work. Try Safari or Chrome for the 3D view.</p>}
        {status === 'failed' && <><p>The 3D view did not load.</p><button className="btn" type="button" onClick={() => location.reload()}>Try again</button></>}
      </div>

      <header className="topbar" ref={bar} inert={covered}>
        {guide ? (
          <>
            <button className="round" type="button" aria-label="Back to all the builds" onClick={() => explore(build)}><Icon name="back" /></button>
            <h1 className="where"><span>{build.name}</span>{done ? 'All done' : placed ? `Step ${placed} of ${total}` : 'Get ready'}</h1>
            <button className="round" type="button" aria-label={quiet ? 'Turn sound on' : 'Turn sound off'} onClick={() => update(toggleMute)}><Icon name={quiet ? 'muted' : 'sound'} /></button>
          </>
        ) : (
          <>
            <button className="round pill" type="button" onClick={() => go({ screen: 'all', id: build.id }, 'push')}><Icon name="grid" />All builds</button>
            <button className="round" type="button" aria-label="Settings" onClick={() => setSheet('settings')}><Icon name="gear" /></button>
          </>
        )}
      </header>
      <button className="round front" type="button" aria-label="Turn it to the front" inert={covered} onClick={() => stage?.resetView()}><Icon name="front" /></button>

      <section className="panel" ref={panel} inert={covered}>
        {guide ? (
          <Guide build={build} step={guide.step} done={done} landed={landed} playing={playing} stars={saved.built.length}
            onMove={(by) => { const r = now.current.route; if (!fresh() && r.screen === 'guide') goStep(r.step + by) }}
            onScrub={(step) => goStep(step, true)}
            onPlay={() => { if (!fresh()) togglePlay() }}
            onSay={() => void say(words)}
            onReplay={() => void stage?.replay()}
            onFinish={complete}
            onAgain={() => { if (!fresh()) go({ screen: 'guide', id: build.id, step: 0, done: false }) }}
            onNextBuild={() => { if (!fresh()) explore(BUILDS[(BUILDS.indexOf(build) + 1) % BUILDS.length]) }} />
        ) : (
          <Explore builds={BUILDS} build={build} stage={settled ? stage : null} theme={saved.theme} built={saved.built}
            started={!!saved.steps[build.id]} onPick={explore} onStart={start} />
        )}
      </section>

      {burst && <Burst onEnd={() => setBurst(false)} />}
      {covered && <AllBuilds builds={BUILDS} current={build} stage={settled ? stage : null} theme={saved.theme} built={saved.built}
        tiles={tiles} onPick={explore} onTiles={() => setSheet('tiles')} onClose={closeAll} />}
      {sheet === 'settings' && <Settings saved={saved} update={update} onTiles={() => setSheet('tiles')} onClose={() => setSheet(null)} />}
      {sheet === 'tiles' && <MyTiles builds={BUILDS} owned={saved.owned} update={update} onClose={() => setSheet(null)} />}
    </div>
  )
}
