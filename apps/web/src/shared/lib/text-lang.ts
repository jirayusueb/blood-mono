const count = (text: string, letters: RegExp) => text.match(letters)?.length ?? 0

/** The `lang` for a text someone wrote, so a screen reader says Thai with a Thai voice. The commoner script wins. */
export const textLang = (text: string) =>
  count(text, /\p{Script=Thai}/gu) > count(text, /\p{Script=Latin}/gu) ? 'th' : undefined
