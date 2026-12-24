import { handOnFocus, isFocusLost } from '@/shared/lib/hand-on-focus'

/** Publish and Archive go once they have done their work. Save is the first button beside them, and stays. */
export const HandFocusToSave = handOnFocus('HandFocusToSave', (button) => {
  const actions = button.parentElement
  return () =>
    requestAnimationFrame(() => {
      if (isFocusLost()) actions?.querySelector('button')?.focus({ preventScroll: true })
    })
})
