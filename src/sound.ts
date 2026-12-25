// Synthesized sounds and the spoken steps. Both start only after the first tap (a browser rule).

let ctx: AudioContext | undefined
let noise: AudioBuffer | undefined
let lastClack = 0

/** Call inside a tap. It also wakes the audio again after a phone call or a locked screen. */
export function unlockAudio() {
  try {
    const session = (navigator as { audioSession?: { type: string } }).audioSession
    if (session) session.type = 'playback' // plays with the iPhone silent switch on
    ctx ??= new AudioContext()
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
  } catch { /* no Web Audio: the app works without sound */ }
}

function tone(type: OscillatorType, from: number, to: number, at: number, len: number, level: number) {
  if (!ctx) return
  const osc = ctx.createOscillator(), gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + len)
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(level, at + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + len)
  osc.connect(gain).connect(ctx.destination)
  osc.start(at)
  osc.stop(at + len + 0.02)
}

function tick(at: number, pitch: number, level: number) {
  if (!ctx) return
  if (!noise) {
    noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.03), ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3
  }
  const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain()
  src.buffer = noise
  band.type = 'bandpass'
  band.frequency.value = pitch
  gain.gain.value = level
  src.connect(band).connect(gain).connect(ctx.destination)
  src.start(at)
}

/** Two felt tiles meeting: a soft thud with a double magnetic tick. */
export function clack() {
  if (ctx?.state !== 'running') return
  const now = ctx.currentTime
  if (now - lastClack < 0.05) return // many tiles can land together in Explore
  lastClack = now
  const vary = 0.92 + Math.random() * 0.16
  tone('sine', 210 * vary, 85, now, 0.09, 0.4)
  tick(now, 1900 * vary, 0.5)
  tick(now + 0.028, 2500 * vary, 0.22)
}

export function fanfare() {
  if (ctx?.state !== 'running') return
  const at = ctx.currentTime + 0.02
  ;[523, 659, 784].forEach((f, i) => tone('triangle', f, f, at + i * 0.12, 0.22, 0.24))
  for (const f of [523, 659, 784, 1047]) tone('triangle', f, f, at + 0.38, 0.9, 0.14)
}

// ---------- Voice ----------

const FRIENDLY = ['Ava', 'Zoe', 'Samantha', 'Allison', 'Google US English', 'Jenny', 'Aria', 'Karen', 'Google UK English Female', 'Moira', 'Daniel']

function pickVoice(): SpeechSynthesisVoice | undefined {
  const all = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang))
  for (const name of FRIENDLY) {
    const found = all.find((v) => v.name.includes(name))
    if (found) return found
  }
  return all.find((v) => v.default)
}

let speaking: SpeechSynthesisUtterance | undefined // kept, or Chrome drops the end event

export function stopVoice() {
  speaking = undefined
  if ('speechSynthesis' in window && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel()
}

/** Reads the text aloud. Resolves at the end, when it is cut off, or when the voice never starts. */
export function say(text: string): Promise<void> {
  if (!('speechSynthesis' in window)) return Promise.resolve()
  stopVoice()
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text)
    const voice = pickVoice()
    if (voice) u.voice = voice
    u.lang = voice?.lang ?? 'en-US'
    u.rate = 0.95
    u.pitch = 1.1
    const timer = setTimeout(resolve, 2500 + text.split(' ').length * 500)
    const end = () => { clearTimeout(timer); resolve() }
    u.addEventListener('end', end)
    u.addEventListener('error', end)
    speaking = u
    speechSynthesis.speak(u)
  })
}
