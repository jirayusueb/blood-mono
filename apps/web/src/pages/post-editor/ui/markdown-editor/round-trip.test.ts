import type { JSONContent } from '@tiptap/core'
import { afterEach, describe, expect, test } from 'vitest'
import { createMarkdownEditor, keepsMeaning, looksTheSameToReaders } from './create-editor'

type Editor = ReturnType<typeof createMarkdownEditor>

const opened: Array<Editor> = []

const open = (content: string) => {
  const element = document.body.appendChild(document.createElement('div'))
  const editor = createMarkdownEditor({ element, content, onChange: () => {} })
  opened.push(editor)
  return editor
}

const openWith = (...content: ReadonlyArray<JSONContent>) => {
  const editor = open('')
  editor.commands.setContent({ type: 'doc', content: [...content] })
  return editor
}

const closeAll = () => {
  for (const editor of opened.splice(0)) editor.destroy()
  document.body.replaceChildren()
}

afterEach(closeAll)

const written = (markdown: string) => open(markdown).getMarkdown()

describe('what the editor writes itself comes back unchanged', () => {
  test.each([
    ['paragraphs', 'one\n\ntwo'],
    ['empty paragraphs', 'one\n\n\n\ntwo'],
    ['a line break', 'one  \ntwo'],
    ['marks', '**bold** *italic* ~~gone~~ `code`'],
    ['marks inside marks', '***both** italic*'],
    ['bold Thai between other words', 'ภาษาไทย**ตัวหนา**ต่อ'],
    ['bold Thai in quotes', 'ก“**คำ**”ข'],
    ['headings', '# One\n\n### Three with **bold**'],
    ['a divider', 'one\n\n---\n\ntwo'],
    ['nested points', '- a\n- b\n  - c'],
    ['empty points inside each other', '- a\n- \n  - &nbsp;\n    - b'],
    ['two lists in a row', '- a\n\n* b'],
    ['numbers that start late', '5. five\n6. six'],
    ['to-dos', '- [ ] a\n- [x] b'],
    ['quotes inside each other', '> > deep'],
    ['a callout', '> [!NOTE]\n> text'],
    ['a callout with code', '> [!WARNING]\n> text\n>\n> ```js\n> a()\n> ```'],
    ['code with tabs', '```go\n\ta()\n```'],
    ['code that holds a fence', '````\n```\n````'],
    ['a diagram', '```mermaid\ngraph TD\nA-->B\n```'],
    ['a table', '| a \\| b | `c` |\n| ------ | :---: |\n| **1**  |     |'],
    ['two tables in a row', '| a   |\n| --- |\n| 1   |\n\n| b   |\n| --- |\n| 2   |'],
    ['an image', '![alt](https://example.com/a.png "title")'],
    ['a link with brackets', '[a (b)](https://example.com/x_(y))'],
    ['a link with a space', '[a](<https://example.com/a b>)'],
    ['an address on its own', 'https://example.com/a_b'],
  ])('%s', (_name, markdown) => {
    expect(written(markdown)).toBe(markdown)
  })
})

describe('Markdown written another way still says the same', () => {
  test.each([
    ['underscores', '__a__ _b_', '**a** *b*'],
    ['a heading over a line', 'Title\n===', '# Title'],
    ['a wrapped line', 'one\ntwo', 'one two'],
    ['a backslash at the end of a line', 'one\\\ntwo', 'one  \ntwo'],
    ['indented code', '    code', '```\ncode\n```'],
    ['plus signs', '+ a\n+ b', '- a\n- b'],
    ['four spaces under a point', '- a\n    - b', '- a\n  - b'],
    ['HTML, which readers see as text', '<b>x</b>', '&lt;b&gt;x&lt;/b&gt;'],
    ['a link by reference', '[a]: https://example.com\n\n[a]', '[a](https://example.com)'],
    ['an image in a sentence', '![a](https://example.com/a.png) text', '![a](https://example.com/a.png)\n\ntext'],
  ])('%s', (_name, markdown, expected) => {
    const editor = open(markdown)
    expect(editor.getMarkdown()).toBe(expected)
    expect(keepsMeaning(editor, markdown)).toBe(true)
  })
})

describe('a post the page editor would change is left to the Markdown editor', () => {
  test.each([
    ['asterisks that may pair in two ways', '**a* b'],
    ['a tab in code under a point, which would become spaces', '- a\n\n  ```go\n  \tb()\n  ```'],
    ['code in a to-do', '- [ ] a\n\n  ```\n  b\n  ```'],
    ['a block of HTML, which readers see as it is typed', '<div>\n*x*\n</div>'],
    ['a named character', '&copy; 2026'],
  ])('%s', (_name, markdown) => {
    expect(keepsMeaning(open(markdown), markdown)).toBe(false)
  })
})

describe('typed text stays the text it is', () => {
  test.each([
    '# no',
    '1. no',
    '1) no',
    '- no',
    '+ no',
    '> no',
    '- [ ] no',
    '---',
    '===',
    '~~~',
    '```',
    '*no*',
    '_no_',
    '~~no~~',
    '[no](b)',
    '![no](b)',
    '[!NOTE]',
    '<b>',
    '&amp;',
    '\\',
    'a | b',
    '5 * 3 * 2',
  ])('%s', (text) => {
    const editor = openWith({ type: 'paragraph', content: [{ type: 'text', text }] })
    const [first, ...others] = open(editor.getMarkdown()).getJSON().content ?? []
    expect(others).toEqual([])
    expect(first).toMatchObject({ type: 'paragraph', content: [{ type: 'text', text }] })
    expect(first?.content?.[0]?.marks ?? []).toEqual([])
    expect(looksTheSameToReaders(editor)).toBe(true)
  })
})

test('bold Thai words keep their quotes outside the asterisks, which would not count beside a letter', () => {
  const bold = { type: 'text', text: '“คำ”', marks: [{ type: 'bold' }] }
  const editor = openWith({ type: 'paragraph', content: [{ type: 'text', text: 'ก' }, bold, { type: 'text', text: 'ข' }] })
  expect(editor.getMarkdown()).toBe('ก“**คำ**”ข')
})

test.each(['tel:123', 'javascript:alert(1)', 'java\nscript:alert(1)', 'file:///etc/hosts'])(
  'a link the backend leaves out is pointed out: %j',
  (href) => {
    const text = { type: 'text', text: 'here', marks: [{ type: 'link', attrs: { href } }] }
    expect(looksTheSameToReaders(openWith({ type: 'paragraph', content: [text] }))).toBe(false)
  },
)

/** Mulberry32. The same posts every time, so that a failure can be looked into. */
const numbersFrom = (seed: number) => (below: number) => {
  seed = (seed + 0x6d2b79f5) | 0
  let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
  return ((mixed ^ (mixed >>> 14)) >>> 0) % below
}

const WORDS =
  'คำ word **bold** **คำ** *it* ~~s~~ `co` [l](https://example.com) https://example.com/a “q” (x) 1. - # * _ & < ! \\ ~'.split(
    ' ',
  )

const postFrom = (seed: number) => {
  const random = numbersFrom(seed)
  const words = () =>
    Array.from({ length: 1 + random(6) }, () => WORDS[random(WORDS.length)]).join(random(3) === 0 ? '' : ' ')
  const quoted = (text: string) => text.replace(/^/gm, '> ')
  const block = (isInside = false): string => {
    const kinds = [
      words,
      words,
      () => `- ${words()}\n- ${words()}`,
      () => `1. ${words()}\n2. ${words()}`,
      () => `\`\`\`js\n${words()}\n\`\`\``,
      () => `## ${words()}`,
      () => `| a | b |\n| --- | --- |\n| ${words()} | x |`,
      () => quoted(block(true)),
      () => `> [!NOTE]\n${quoted(block(true))}`,
    ]
    return kinds[random(isInside ? 5 : kinds.length)]!()
  }
  return Array.from({ length: 1 + random(4) }, () => block()).join('\n\n')
}

test('a post the editor accepts can be opened and saved again without a change', () => {
  let accepted = 0
  for (let seed = 0; seed < 400; seed += 1) {
    const post = postFrom(seed)
    const editor = open(post)
    if (keepsMeaning(editor, post)) {
      accepted += 1
      const saved = editor.getMarkdown()
      const again = open(saved)
      expect(again.getMarkdown(), `seed ${seed}: ${post}`).toBe(saved)
      expect(keepsMeaning(again, saved), `seed ${seed}: ${post}`).toBe(true)
    }
    closeAll()
  }
  // Refusing everything would pass too.
  expect(accepted).toBeGreaterThan(200)
}, 30_000)
