import { Mount } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Placeholder, TextLines } from '@/shared/ui/placeholder'
import { Textarea } from '@/shared/ui/textarea'
import type { FieldName } from '../model/post-fields'
import type { PostFormModel } from '../model/post-form'
import { Message } from '../model/post-form-message'
import { type EditorReport, MarkdownEditor } from './markdown-editor'

type H = Html.H<typeof Message.Type>

export const fieldRefs = {
  title: Html.ref('PostForm.title', 'input'),
  slug: Html.ref('PostForm.slug', 'input'),
  tags: Html.ref('PostForm.tags', 'input'),
  content: Html.ref('PostForm.content', 'textarea'),
}

const describedBy = (h: H, name: FieldName, isAtFault: boolean) =>
  [h.id(`${name}-hint`), isAtFault && h.id('error')].filter(Boolean).join(' ')

export const TextField = (
  h: H,
  {
    model,
    name,
    label,
    hint,
    placeholder,
    isRequired = false,
    isFixed = false,
  }: {
    model: PostFormModel
    name: 'title' | 'slug' | 'tags'
    label: string
    hint: string
    placeholder: string
    isRequired?: boolean
    isFixed?: boolean
  },
) => {
  const isAtFault = model.fieldAtFault === name
  return h.div
    .key(name)
    .class('flex flex-col gap-2')
    .children(
      Label(h).attr('for', h.id(name)).children(label),
      Input(h, {
        props: { value: model[name] },
        onUpdate: ({ value }) => Message.ChangedField({ name, value }),
      })
        .class(isFixed && 'is-fixed')
        .ref(fieldRefs[name])
        .attrs({
          id: h.id(name),
          placeholder,
          required: isRequired ? '' : undefined,
          readonly: model.isBusy || isFixed ? '' : undefined,
          'aria-invalid': isAtFault ? 'true' : undefined,
          'aria-describedby': describedBy(h, name, isAtFault),
        }),
      h.p
        .id(h.id(`${name}-hint`))
        .class('text-muted-foreground text-meta')
        .children(hint),
    )
}

const messageOf = (report: EditorReport) => {
  switch (report._tag) {
    case 'Ready':
      return Message.OpenedEditor()
    case 'Wrote':
      return Message.ChangedField({ name: 'content', value: report.markdown })
    case 'Compared':
      return Message.ComparedWithReaders({ isSame: report.isSame })
    case 'Unsafe':
      return Message.FoundUnsafeMarkdown()
    case 'Missing':
      return Message.MissedEditor()
  }
}

const whyMarkdownText = {
  unsafe: 'This text is shown as Markdown, because the page editor would change some of it.',
  missing: 'The page editor could not be loaded. Write in Markdown for now, or press “Edit as a page” to try again.',
}

/** The text of the post, in the page editor or as Markdown. */
export const ContentField = (h: H, model: PostFormModel) => {
  const isAtFault = model.fieldAtFault === 'content'

  const asMarkdown = () =>
    Textarea(h, {
      class: 'min-h-96 font-mono',
      props: { value: model.content },
      onUpdate: ({ value }) => Message.ChangedField({ name: 'content', value }),
    })
      .ref(fieldRefs.content)
      .attrs({
        id: h.id('content'),
        placeholder: 'Start writing…',
        'aria-invalid': isAtFault ? 'true' : undefined,
        'aria-describedby': describedBy(h, 'content', isAtFault),
      })

  const asPage = () =>
    h.div.class('markdown-editor').children(
      h.div
        .key('editor')
        .class('contents')
        .onMount(
          MarkdownEditor({
            content: model.content,
            id: h.id('content'),
            describedBy: describedBy(h, 'content', isAtFault),
            isAtFault,
          }).pipe(Mount.map(messageOf)),
        ),
      !model.isEditorOpen && Placeholder(h, TextLines(h)),
    )

  return h.div
    .key('content')
    .class('flex flex-col gap-2')
    .children(
      h.div.class('flex flex-wrap items-center justify-between gap-x-4').children(
        Label(h).attr('for', h.id('content')).children('Content'),
        h.button
          .class('inline-link text-meta tap-area cursor-pointer')
          .attr('type', 'button')
          .on('click', Message.SwitchedView())
          .children(model.showsMarkdown ? 'Edit as a page' : 'Edit as Markdown'),
      ),
      h.p
        .attr('role', 'status')
        .class('text-meta empty:hidden')
        .children(model.whyMarkdown !== null && whyMarkdownText[model.whyMarkdown]),
      model.showsMarkdown ? asMarkdown() : asPage(),
      h.p
        .id(h.id('content-hint'))
        .class('text-muted-foreground text-meta')
        .attr('aria-live', 'polite')
        .children(
          model.looksTheSameToReaders
            ? 'Kept as Markdown. Paste a link to an image to add it.'
            : 'Readers will see part of this differently. Press “Edit as Markdown” to check it.',
        ),
    )
}
