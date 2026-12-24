import { createCssVariablesTheme, createHighlighterCore, type HighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import { type CodeLanguage, codeTheme } from './code-languages'

let highlighter: Promise<HighlighterCore> | undefined

export const loadHighlighter = async (languages: ReadonlyArray<CodeLanguage>) => {
  highlighter ??= createHighlighterCore({
    themes: [createCssVariablesTheme({ name: codeTheme })],
    // Some grammars hold a pattern JavaScript can't run. Skipping it costs a colour, not the page.
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  })
  const ready = await highlighter
  await ready.loadLanguage(...languages.map(({ load }) => load))
  return ready
}
