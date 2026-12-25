import { mergeAttributes, Node } from '@tiptap/core'
import { element, iconElement } from '@/shared/lib/build-element'
import { type CalloutKind, calloutKinds, callouts } from '@/shared/lib/markdown'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    callout: { setCallout: (kind: CalloutKind) => ReturnType }
  }
}

const OPENING = new RegExp(`^ {0,3}> ?\\[!(${calloutKinds.join('|')})\\][ \\t]*(?:\\n|$)((?: {0,3}>.*(?:\\n|$))*)`, 'i')

export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes: () => ({
    kind: {
      default: 'note',
      parseHTML: (node: HTMLElement) => node.getAttribute('data-kind'),
      renderHTML: ({ kind }: { kind?: CalloutKind }) => ({ 'data-kind': kind }),
    },
  }),
  // A published post names the kind in words too.
  parseHTML: () => [{ tag: 'div.callout' }, { tag: '.callout-title', ignore: true, priority: 60 }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes({ class: 'callout' }, HTMLAttributes), 0],

  markdownTokenizer: {
    name: 'callout',
    level: 'block',
    start: (source) => source.search(/^ {0,3}> ?\[!/m),
    tokenize: (source, _tokens, lexer) => {
      const [raw, kind, quoted] = OPENING.exec(source) ?? []
      if (raw === undefined || kind === undefined || quoted === undefined) return undefined
      return {
        type: 'callout',
        raw,
        kind: kind.toLowerCase(),
        tokens: lexer.blockTokens(quoted.replace(/^ {0,3}> ?/gm, '').replace(/^\s*\n/, '')),
      }
    },
  },
  parseMarkdown: (token, helpers) => {
    const content = (helpers.parseBlockChildren ?? helpers.parseChildren)(token.tokens ?? [])
    return helpers.createNode('callout', { kind: token.kind }, content.length === 0 ? [{ type: 'paragraph' }] : content)
  },
  renderMarkdown: (node, helpers) => {
    const text = helpers.renderChildren(node.content ?? [], '\n\n')
    // Only a paragraph may stand right under the name; anything else would be read as part of its line.
    const gap = node.content?.[0]?.type === 'paragraph' ? [] : ['']
    const lines = [`[!${String(node.attrs?.kind).toUpperCase()}]`, ...gap, ...text.split('\n')]
    return lines.map((line) => (line === '' ? '>' : `> ${line}`)).join('\n')
  },

  addCommands() {
    return {
      setCallout:
        (kind) =>
        ({ commands }) =>
          commands.wrapIn(this.name, { kind }),
    }
  },

  addNodeView() {
    return ({ node, editor, getPos }) => {
      const icon = element('span')
      const choice = element(
        'select',
        { 'aria-label': 'Kind of callout' },
        ...calloutKinds.map((kind) => element('option', { value: kind }, callouts[kind].label)),
      )
      const title = element('div', { class: 'callout-title', contenteditable: 'false' }, icon, choice)
      const contentDOM = element('div', { class: 'callout-content' })
      const dom = element('div', { class: 'callout' }, title, contentDOM)

      const show = (kind: CalloutKind) => {
        dom.dataset.kind = kind
        icon.replaceChildren(iconElement(callouts[kind].icon))
        choice.value = kind
      }
      show(node.attrs.kind)
      choice.addEventListener('change', () => {
        const position = getPos()
        if (position === undefined) return
        editor.view.dispatch(editor.state.tr.setNodeAttribute(position, 'kind', choice.value))
        editor.commands.focus()
      })

      return {
        dom,
        contentDOM,
        update: (next) => {
          if (next.type !== node.type) return false
          show(next.attrs.kind)
          return true
        },
        stopEvent: ({ target }) => target instanceof globalThis.Node && title.contains(target),
        ignoreMutation: ({ target }) => !contentDOM.contains(target),
      }
    }
  },
})
