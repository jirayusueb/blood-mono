interface Shortcut<M> {
  readonly key: string
  readonly mod: true
  readonly shift?: false
  readonly whileTyping: true
  readonly message: M
}

/** ⌘ or Ctrl with a letter, also with Caps Lock on, and `thaiKey` for the same key on a Thai keyboard. */
export const shortcut = <M>(letter: string, thaiKey: string, message: M): ReadonlyArray<Shortcut<M>> => [
  { key: letter, mod: true, whileTyping: true, message },
  { key: letter.toUpperCase(), mod: true, shift: false, whileTyping: true, message },
  { key: thaiKey, mod: true, whileTyping: true, message },
]
