import { Effect } from 'effect'
import { Mount } from 'effect/ui'
import { hiss, openSpeaker, prefersSilence, tone } from '@/shared/lib/sound'

const WIDE_KEYS = new Set(['Space', 'Enter', 'Backspace'])
const SILENT_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Escape', 'Tab'])

/** Each key of a real keyboard sounds a little different, and the same every time. */
const pitchOf = (code: string) => {
  const place = [...code].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 101, 7)
  return (WIDE_KEYS.has(code) ? 0.72 : 0.94 + place * 0.0014) * (0.985 + Math.random() * 0.03)
}

/** The switch clicks, then the key lands on the plate. */
const press = (code: string) => {
  const { audio, noise } = openSpeaker()
  const pitch = pitchOf(code)
  hiss(audio, noise, 5200 * pitch, 3600 * pitch, 0.009, { peak: 0.16, attack: 0.0006 })
  hiss(audio, noise, 1300 * pitch, 700 * pitch, 0.032, { peak: 0.2, attack: 0.002 })
  tone(audio, 230 * pitch, 110 * pitch, 0.055, { peak: 0.1, attack: 0.002 })
}

/** The key coming back up: the same parts, higher and much quieter. */
const release = (code: string) => {
  const { audio, noise } = openSpeaker()
  const pitch = pitchOf(code)
  hiss(audio, noise, 4300 * pitch, 3000 * pitch, 0.012, { peak: 0.07, attack: 0.0008 })
}

/** Makes typing in a field sound like a mechanical keyboard. */
export const KeySounds = Mount.make('KeySounds', { args: {} }, (field: HTMLElement) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const stop = new AbortController()
      const held = new Set<string>()
      let typedByKey = false

      field.addEventListener(
        'keydown',
        ({ code, key, repeat, metaKey, ctrlKey }) => {
          typedByKey = code !== ''
          if (!typedByKey || repeat || metaKey || ctrlKey || SILENT_KEYS.has(key) || prefersSilence()) return
          held.add(code)
          press(code)
        },
        { signal: stop.signal },
      )
      field.addEventListener(
        'keyup',
        ({ code }) => {
          if (held.delete(code)) release(code)
        },
        { signal: stop.signal },
      )
      // A phone's keyboard doesn't say which key it was, only that the text changed.
      field.addEventListener(
        'input',
        () => {
          if (!typedByKey && !prefersSilence()) press('')
        },
        { signal: stop.signal },
      )
      return stop
    }),
    (stop) => Effect.sync(() => stop.abort()),
  ).pipe(Effect.andThen(Effect.never)),
)
