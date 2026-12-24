import { hiss, openSpeaker, prefersSilence, tone } from '@/shared/lib/sound'

/**
 * The click of blood-lang.org, adapted from `site/Click.ts` in anomalyco/blood.
 * MIT License, Copyright (c) 2026 Anomaly.
 */

/** A pointer that moved further than this between press and release was dragging, not clicking. */
const DRAG_PIXELS = 5

const makeClick = () => {
  let heat = 0
  let last = -Infinity

  return () => {
    const { audio, noise } = openSpeaker()
    // Presses in quick succession get quieter.
    const now = performance.now()
    heat = Math.min(1, heat * Math.exp((last - now) / 900) + 0.12)
    last = now
    const loudness = 1 - 1.06 * Math.max(0, heat - 0.2)
    const pitch = 1500 + Math.random() * 180
    hiss(audio, noise, 3400, 2300, 0.014, { peak: 0.19 * loudness, attack: 0.0008 })
    tone(audio, pitch, pitch * 0.5, 0.022, { peak: 0.08 * loudness, attack: 0.001 })
    tone(audio, 210, 120, 0.04, { peak: 0.08 * loudness, attack: 0.002 })
  }
}

/** Gives every button and link on the page a click. Readers who ask for less motion get none. */
export const playClicks = () => {
  const click = makeClick()
  let pressedAt = { x: 0, y: 0 }

  document.addEventListener(
    'pointerdown',
    ({ clientX: x, clientY: y }) => {
      pressedAt = { x, y }
    },
    { passive: true },
  )
  // Capturing, so that it hears clicks whose handler stops them.
  document.addEventListener(
    'click',
    (event) => {
      if (prefersSilence() || !(event.target instanceof Element)) return
      if (event.target.closest('button:not(:disabled), a[href]') === null) return
      const isFromPointer = event.detail > 0
      if (isFromPointer && Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y) > DRAG_PIXELS) return
      click()
    },
    { capture: true },
  )
}
