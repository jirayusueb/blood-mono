import type { CodeLanguage } from './code-languages'

export { type CalloutKind, calloutKinds, callouts } from './callouts'
export { type CodeLanguage, codeLanguageOf, codeLanguages, codeTheme } from './code-languages'
export { copyButton, copyOnClick } from './copy-code'
export { imageSizeOf, withImageSize } from './image-size'

// Shiki and Mermaid are large, so they are fetched when a post first needs them.
export const loadHighlighter = async (languages: ReadonlyArray<CodeLanguage>) =>
  (await import('./highlight-code')).loadHighlighter(languages)

export const drawDiagram = async (source: string, id?: string) =>
  (await import('./draw-diagram')).drawDiagram(source, id)
