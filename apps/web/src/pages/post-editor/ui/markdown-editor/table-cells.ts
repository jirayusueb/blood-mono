import { type Editor, Extension } from '@tiptap/core'
import { TableCell, TableHeader } from '@tiptap/extension-table'
import { Plugin, TextSelection } from '@tiptap/pm/state'
import { isInTable, nextCell, selectionCell } from '@tiptap/pm/tables'

// A cell in Markdown is one line of text.
export const CellOfText = TableCell.extend({ content: 'paragraph' })
export const HeaderOfText = TableHeader.extend({ content: 'paragraph' })

const goToCellBelow = (editor: Editor) => {
  const below = nextCell(selectionCell(editor.state), 'vert', 1)
  if (below === null || below === undefined) return false
  const { tr } = editor.state
  editor.view.dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(below.pos + 1))).scrollIntoView())
  return true
}

const MOST_COLUMNS = 50

const BLOCKS = 'p, div, li, ul, ol, h1, h2, h3, h4, h5, h6, pre, blockquote'

const addCellBefore = (row: HTMLTableRowElement, before: number) => {
  const cell = row.ownerDocument.createElement('td')
  row.insertBefore(cell, row.cells[before] ?? null)
}

/** A cell in Markdown can't span others, so one that does becomes several, of which the first keeps the text. */
const splitSpans = (table: HTMLTableElement) => {
  const rows = [...table.rows]
  // A title over the whole table often spans more columns than there are, so a cell on its own doesn't count.
  const widths = rows.map(({ cells }) =>
    cells.length === 1 ? 1 : [...cells].reduce((width, { colSpan }) => width + colSpan, 0),
  )
  const columns = Math.min(MOST_COLUMNS, Math.max(...widths))
  for (const row of rows) {
    for (const cell of [...row.cells]) {
      const width = Math.min(cell.colSpan, columns)
      cell.removeAttribute('colspan')
      for (let added = 1; added < width; added += 1) {
        cell.after(cell.cloneNode())
      }
    }
  }
  rows.forEach((row, at) => {
    for (const cell of [...row.cells]) {
      const below = rows.slice(at + 1, cell.rowSpan === 0 ? undefined : at + cell.rowSpan)
      cell.removeAttribute('rowspan')
      for (const lower of below) addCellBefore(lower, cell.cellIndex)
    }
  })
}

/** Puts all that a pasted cell holds on one line. The rest of it would be pushed into cells of its own. */
const withPlainCells = (html: string) => {
  if (!/<t[dh]\b/i.test(html)) return html
  const { body } = new DOMParser().parseFromString(html, 'text/html')
  body.querySelectorAll('table').forEach(splitSpans)
  for (const cell of body.querySelectorAll('td, th')) {
    cell.querySelectorAll('br').forEach((br) => br.replaceWith(' '))
    cell.querySelectorAll(BLOCKS).forEach((block) => block.replaceWith(' ', ...block.childNodes, ' '))
  }
  return body.innerHTML
}

/** Enter goes to the cell below, and makes a row for it after the last. */
export const CellKeys = Extension.create({
  name: 'cellKeys',
  priority: 1000,
  addProseMirrorPlugins: () => [new Plugin({ props: { transformPastedHTML: withPlainCells } })],
  addKeyboardShortcuts() {
    const stay = () => isInTable(this.editor.state)
    return {
      Enter: () => {
        if (!isInTable(this.editor.state)) return false
        if (!goToCellBelow(this.editor)) {
          this.editor.commands.addRowAfter()
          goToCellBelow(this.editor)
        }
        return true
      },
      'Shift-Enter': stay,
      'Mod-Enter': stay,
    }
  },
})
