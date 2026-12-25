import { Effect, Queue, Schema, Stream } from 'effect'
import { Mount } from 'effect/ui'
import type { Editor } from '@tiptap/core'

const COMPARE_AFTER_MS = 500

const Args = Schema.Struct({
  content: Schema.String,
  /** The ids that name the text, and those that describe it. */
  id: Schema.String,
  describedBy: Schema.String,
  isAtFault: Schema.Boolean,
})

export type EditorReport =
  | { readonly _tag: 'Ready' }
  | { readonly _tag: 'Wrote'; readonly markdown: string }
  /** Some time after the last change: whether readers will see what the editor shows. */
  | { readonly _tag: 'Compared'; readonly isSame: boolean }
  /** It would change what the text says to readers. */
  | { readonly _tag: 'Unsafe' }
  /** Its file didn't load. */
  | { readonly _tag: 'Missing' }

/** The page editor, which reports the post's Markdown on every change. */
export const MarkdownEditor = Mount.makeStream(
  'MarkdownEditor',
  { args: Args.fields },
  (node: HTMLElement, first, changes) =>
    Stream.callback<EditorReport>((queue) =>
      Effect.gen(function* () {
        const { createMarkdownEditor, keepsMeaning, looksTheSameToReaders, readyToWrite } = yield* Effect.tryPromise(
          () => import('./create-editor'),
        )
        // What the editor itself last said comes back as an argument, and must not reset the cursor.
        let known = first.content
        let comparing: ReturnType<typeof setTimeout> | undefined
        const editor: Editor = yield* Effect.acquireRelease(
          Effect.sync(() =>
            createMarkdownEditor({
              element: node,
              content: first.content,
              onChange: (markdown) => {
                known = markdown
                Queue.offerUnsafe(queue, { _tag: 'Wrote', markdown })
                clearTimeout(comparing)
                comparing = setTimeout(
                  () => Queue.offerUnsafe(queue, { _tag: 'Compared', isSame: looksTheSameToReaders(editor) }),
                  COMPARE_AFTER_MS,
                )
              },
            }),
          ),
          (editor) =>
            Effect.sync(() => {
              clearTimeout(comparing)
              editor.destroy()
            }),
        )
        if (!keepsMeaning(editor, first.content)) {
          Queue.offerUnsafe(queue, { _tag: 'Unsafe' })
          return yield* Effect.never
        }
        readyToWrite(editor)
        const text = editor.view.dom

        // A label's click reaches only the browser's own fields.
        const label = document.querySelector(`label[for="${CSS.escape(first.id)}"]`)
        const focus = () => editor.commands.focus()
        yield* Effect.acquireRelease(
          Effect.sync(() => label?.addEventListener('click', focus)),
          () => Effect.sync(() => label?.removeEventListener('click', focus)),
        )

        let wasAtFault = false
        const follow = ({ content, id, describedBy, isAtFault }: typeof first) => {
          text.id = id
          text.setAttribute('aria-describedby', describedBy)
          if (isAtFault) text.setAttribute('aria-invalid', 'true')
          else text.removeAttribute('aria-invalid')
          if (content !== known) {
            known = content
            editor.commands.setContent(content, { contentType: 'markdown', emitUpdate: false })
            if (!keepsMeaning(editor, content)) Queue.offerUnsafe(queue, { _tag: 'Unsafe' })
            readyToWrite(editor)
          }
          if (isAtFault && !wasAtFault) focus()
          wasAtFault = isAtFault
        }
        follow(first)
        Queue.offerUnsafe(queue, { _tag: 'Ready' })
        yield* Stream.runForEach(changes, (next) => Effect.sync(() => follow(next)))
        return yield* Effect.never
      }).pipe(
        Effect.catch((cause) =>
          Effect.logWarning('The editor could not be loaded', cause).pipe(
            Effect.andThen(Effect.sync(() => Queue.offerUnsafe(queue, { _tag: 'Missing' }))),
            Effect.andThen(Effect.never),
          ),
        ),
      ),
    ),
)
