import { CodeBlock } from '@tiptap/extension-code-block'
import { Fragment } from '@tiptap/pm/model'
import { createHighlightPlugin, type Parser } from 'prosemirror-highlight'
import { createParser } from 'prosemirror-highlight/shiki'
import { element } from '@/shared/lib/build-element'
import { letKeyboardScroll } from '@/shared/lib/keyboard-scroll'
import {
  codeLanguageOf,
  codeLanguages,
  codeTheme,
  copyButton,
  copyOnClick,
  drawDiagram,
  loadHighlighter,
} from '@/shared/lib/markdown'
import { fenceFor } from './inline-markdown'

const DRAWING_PAUSE_MS = 400

const makeHighlighter = (): Parser => {
  const parsers = new Map<string, Parser>()
  const broken = new Set<string>()
  return (options) => {
    const language = codeLanguageOf(options.language)
    if (language === undefined || broken.has(language.id)) return []
    const parse = parsers.get(language.id)
    if (parse !== undefined) return parse({ ...options, language: language.id })
    return loadHighlighter([language]).then(
      (highlighter) => {
        parsers.set(language.id, createParser(highlighter, { theme: codeTheme } as never))
      },
      () => {
        broken.add(language.id)
      },
    )
  }
}

const languageOptions = () => [
  element('option', { value: '' }, 'Plain text'),
  element('option', { value: 'mermaid' }, 'Diagram (Mermaid)'),
  ...codeLanguages.map(({ id, label }) => element('option', { value: id }, label)),
]

/** A code block with its language, a copy button and, for Mermaid, its drawing below. */
export const CodeBlockWithBar = CodeBlock.extend({
  // In a published post there is more around the code, and a drawing in place of a diagram's.
  parseHTML() {
    return [
      ...(this.parent?.() ?? []),
      {
        tag: '.diagram[data-source]',
        getAttrs: () => ({ language: 'mermaid' }),
        getContent: (drawing, schema) => Fragment.from(schema.text((drawing as HTMLElement).dataset.source ?? '')),
      },
      { tag: '.code-block-bar', ignore: true },
      { tag: '.diagram-source', ignore: true },
    ]
  },

  renderMarkdown: (node) => {
    const code = (node.content ?? []).map(({ text }) => text ?? '').join('')
    const fence = fenceFor(code, 3)
    return `${fence}${node.attrs?.language ?? ''}\n${code}\n${fence}`
  },

  addProseMirrorPlugins() {
    return [...(this.parent?.() ?? []), createHighlightPlugin({ parser: makeHighlighter() })]
  },

  addNodeView() {
    return ({ node, editor, getPos }) => {
      const choice = element('select', { 'aria-label': 'Language' }, ...languageOptions())
      const copy = copyButton()
      const bar = element('div', { class: 'code-block-bar', contenteditable: 'false' }, choice, copy)
      const contentDOM = element('code', { spellcheck: 'false' })
      const drawing = element('div', { class: 'diagram', 'data-label': 'Diagram', contenteditable: 'false' })
      const problem = element('p', { class: 'diagram-problem', contenteditable: 'false', role: 'status' })
      const dom = element('div', { class: 'code-block' }, bar, element('pre', {}, contentDOM), drawing, problem)

      let current = node
      let drawn: string | undefined
      let pause: ReturnType<typeof setTimeout> | undefined

      const draw = async (source: string) => {
        drawn = source
        const isLatest = () => drawn === source
        try {
          const svg = await drawDiagram(source)
          if (!isLatest()) return
          drawing.innerHTML = svg
          problem.textContent = ''
          letKeyboardScroll(drawing)
        } catch (error) {
          if (isLatest())
            problem.textContent =
              error instanceof Error ? (error.message.split('\n')[0] ?? '') : 'This cannot be drawn.'
        }
      }

      const show = () => {
        const written: string = current.attrs.language ?? ''
        const known = written === 'mermaid' ? 'mermaid' : (codeLanguageOf(written)?.id ?? written)
        if (![...choice.options].some(({ value }) => value === known)) {
          choice.append(element('option', { value: known }, known))
        }
        choice.value = known

        const isDiagram = known === 'mermaid'
        drawing.hidden = !isDiagram
        problem.hidden = !isDiagram
        const source = current.textContent
        clearTimeout(pause)
        if (!isDiagram || source === drawn) return
        if (source.trim() === '') {
          drawn = undefined
          drawing.replaceChildren()
          problem.textContent = ''
          return
        }
        pause = setTimeout(() => void draw(source), drawn === undefined ? 0 : DRAWING_PAUSE_MS)
      }

      show()
      copy.addEventListener('click', copyOnClick)
      choice.addEventListener('change', () => {
        const position = getPos()
        if (position === undefined) return
        editor.view.dispatch(editor.state.tr.setNodeAttribute(position, 'language', choice.value || null))
        editor.commands.focus()
      })

      return {
        dom,
        contentDOM,
        update: (next) => {
          if (next.type !== node.type) return false
          current = next
          show()
          return true
        },
        destroy: () => clearTimeout(pause),
        stopEvent: ({ target }) => target instanceof Node && bar.contains(target),
        ignoreMutation: ({ target }) => !contentDOM.contains(target),
      }
    }
  },
})
