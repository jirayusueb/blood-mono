import { prefersStill } from './reduced-motion'

/**
 * What the sounds are made of, adapted from `site/SfxVoice.ts` in anomalyco/blood.
 * MIT License, Copyright (c) 2026 Anomaly.
 */

const QUIET = 0.0001

interface Loudness {
  readonly peak: number
  /** Seconds until it is at its loudest. */
  readonly attack: number
}

/** The volume over the short life of a sound. */
const swell = (audio: AudioContext, { peak, attack }: Loudness, length: number) => {
  const now = audio.currentTime
  const volume = audio.createGain()
  volume.gain.setValueAtTime(QUIET, now)
  volume.gain.exponentialRampToValueAtTime(Math.max(QUIET * 2, peak), now + attack)
  volume.gain.exponentialRampToValueAtTime(QUIET, now + length)
  volume.connect(audio.destination)
  return volume
}

export const tone = (audio: AudioContext, from: number, to: number, length: number, loudness: Loudness) => {
  const now = audio.currentTime
  const sine = audio.createOscillator()
  sine.frequency.setValueAtTime(from, now)
  sine.frequency.exponentialRampToValueAtTime(to, now + length)
  sine.connect(swell(audio, loudness, length))
  sine.start(now)
  sine.stop(now + length + 0.02)
}

export const hiss = (
  audio: AudioContext,
  noise: AudioBuffer,
  from: number,
  to: number,
  length: number,
  loudness: Loudness,
) => {
  const now = audio.currentTime
  const source = audio.createBufferSource()
  const band = audio.createBiquadFilter()
  source.buffer = noise
  band.type = 'bandpass'
  band.Q.value = 1.1
  band.frequency.setValueAtTime(from, now)
  band.frequency.exponentialRampToValueAtTime(to, now + length)
  source.connect(band).connect(swell(audio, loudness, length))
  source.start(now, Math.random() * 0.4, length + 0.02)
}

const makeNoise = (audio: AudioContext) => {
  const noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  return noise
}

let speaker: { readonly audio: AudioContext; readonly noise: AudioBuffer } | undefined

/** Only call it while handling a press: Safari starts audio only then, and stops it when the page is put away. */
export const openSpeaker = () => {
  if (speaker === undefined) {
    const audio = new AudioContext()
    speaker = { audio, noise: makeNoise(audio) }
  }
  if (speaker.audio.state !== 'running') void speaker.audio.resume().catch(() => {})
  return speaker
}

/** Readers who ask for less motion get no sounds either. */
export const prefersSilence = prefersStill
