import { Layer, Schema } from 'effect'
import { Command, Component, Router, type View } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Blog, OwnPost } from '@/shared/api'
import { AppRoute } from '@/shared/config'
import { Badge } from '@/shared/ui/badge'
import { Button, buttonVariants } from '@/shared/ui/button'
import { ErrorAlert } from '@/shared/ui/error-alert'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Textarea } from '@/shared/ui/textarea'
import { ArchivePost, CreatePost, DeleteDraft, SavePost } from '../api/change-post'
import { draftOf, type FieldName, fieldsOf } from '../model/post-fields'
import { Message } from '../model/post-form-message'

const Navigation = Router.navigable(AppRoute)

/** Keeps what was typed until it is saved. */
export const PostForm = Html.component({
  name: 'PostForm',
  props: Schema.Struct({ post: Schema.NullOr(OwnPost) }),
  model: Schema.Struct({
    title: Schema.String,
    slug: Schema.String,
    content: Schema.String,
    tags: Schema.String,
    confirmingDelete: Schema.Boolean,
    notice: Schema.NullOr(Schema.String),
    error: Schema.NullOr(Schema.String),
  }),
  message: Message,
})
  .make({
    init: ($) => ({ ...fieldsOf($.props.post), confirmingDelete: false, notice: null, error: null }),
    update: {
      ChangedField: ($, { name, value }) => $.set({ ...$.model, [name]: value, notice: null }),
      SubmittedForm: ($) => {
        const draft = draftOf($.model)
        const { post } = $.props
        return $.evolve({ notice: null, error: null }).run(
          post === null
            ? CreatePost.make({ draft })
            : SavePost.make({ id: post.id, draft, publish: false }),
        )
      },
      ClickedPublish: ($) =>
        $.props.post === null
          ? $.model
          : $.evolve({ notice: null, error: null }).run(
              SavePost.make({ id: $.props.post.id, draft: draftOf($.model), publish: true }),
            ),
      ClickedArchive: ($) =>
        $.props.post === null
          ? $.model
          : $.evolve({ notice: null, error: null }).run(ArchivePost.make({ id: $.props.post.id })),
      ClickedDelete: ($) => $.evolve({ confirmingDelete: true }),
      CancelledDelete: ($) => $.evolve({ confirmingDelete: false }),
      ConfirmedDelete: ($) =>
        $.props.post === null
          ? $.model
          : $.evolve({ notice: null, error: null }).run(DeleteDraft.make({ id: $.props.post.id })),
      CreatedPost: ($, { post }) =>
        $.run(Navigation.EditPost.replace({ params: { id: post.id } }).pipe(Command.asNoop)),
      // The backend tidies the address and the tags, so show what it stored.
      ChangedPost: ($, { post, notice }) => $.set({ ...$.model, ...fieldsOf(post), notice }),
      // Archiving saves nothing, so what was typed stays.
      ArchivedPost: ($) => $.evolve({ notice: 'Archived. Only you can see it now.' }),
      DeletedPost: ($) => $.run(Navigation.MyPosts.replace().pipe(Command.asNoop)),
      FailedChange: ($, { reason }) => $.evolve({ error: reason, confirmingDelete: false }),
    },
    view: (h, model) => {
      const { post } = h.props
      const status = post?.status ?? 'draft'
      const busy =
        h.isRunning(CreatePost) || h.isRunning(SavePost) || h.isRunning(ArchivePost) || h.isRunning(DeleteDraft)

      const input = (name: 'title' | 'slug' | 'tags', disabled = false) =>
        Input(h, {
          props: { value: model[name], disabled: busy || disabled },
          onUpdate: ({ value }) => Message.ChangedField({ name, value }),
        }).attrs({ id: h.id(name), 'aria-describedby': h.id(`${name}-hint`) })
      const field = (
        name: FieldName,
        label: string,
        control: View.Content<typeof Message.Type>,
        hint: string,
      ) =>
        h.div.class('flex flex-col gap-2').children(
          Label(h).attr('for', h.id(name)).children(label),
          control,
          h.p.id(h.id(`${name}-hint`)).class('text-muted-foreground text-sm').children(hint),
        )

      return h.form.class('flex flex-col gap-5').on('submit', Message.SubmittedForm()).children(
        post !== null &&
          h.div.class('flex items-center gap-3').children(
            Badge(h, { variant: status === 'published' ? 'default' : 'secondary' }).children(status),
            status === 'published' &&
              h.a
                .class('text-sm underline underline-offset-4')
                .attr('href', AppRoute.Post.href({ params: { slug: post.slug } }))
                .children('Read it'),
          ),
        field('title', 'Title', input('title').attr('required', ''), 'Up to 200 characters.'),
        field(
          'slug',
          'Address',
          input('slug', status !== 'draft'),
          status === 'draft'
            ? post === null
              ? 'The end of the post’s link. Leave it empty to make one from the title.'
              : 'The end of the post’s link. It is fixed once you publish.'
            : 'Fixed since the post was published, so shared links keep working.',
        ),
        field('tags', 'Tags', input('tags'), 'Up to 10, separated by commas.'),
        field(
          'content',
          'Content',
          Textarea(h, {
            class: 'min-h-80 font-mono',
            props: { value: model.content, disabled: busy },
            onUpdate: ({ value }) => Message.ChangedField({ name: 'content', value }),
          }).attrs({ id: h.id('content'), 'aria-describedby': h.id('content-hint') }),
          'Written in Markdown.',
        ),
        model.error !== null && ErrorAlert(h, model.error),
        h.p.attr('role', 'status').class('text-sm empty:hidden').children(model.notice),
        model.confirmingDelete
          ? h.div.class('flex flex-wrap items-center gap-2').children(
              h.p.class('text-sm').children('Delete this draft? It can’t be brought back.'),
              Button(h, {
                variant: 'destructive',
                props: { disabled: busy },
                onPress: Message.ConfirmedDelete(),
              }).children('Delete draft'),
              Button(h, {
                variant: 'ghost',
                props: { disabled: busy },
                onPress: Message.CancelledDelete(),
              }).children('Keep it'),
            )
          : h.div.class('flex flex-wrap gap-2').children(
              Button(h, {
                variant: post === null || status === 'published' ? 'default' : 'outline',
                props: { type: 'submit', disabled: busy },
              }).children(status === 'draft' ? 'Save draft' : 'Save'),
              post !== null &&
                status !== 'published' &&
                Button(h, {
                  props: { disabled: busy },
                  onPress: Message.ClickedPublish(),
                }).children(status === 'draft' ? 'Publish' : 'Publish again'),
              status === 'published' &&
                Button(h, {
                  variant: 'outline',
                  props: { disabled: busy },
                  onPress: Message.ClickedArchive(),
                }).children('Archive'),
              post !== null &&
                status === 'draft' &&
                Button(h, {
                  variant: 'ghost',
                  props: { disabled: busy },
                  onPress: Message.ClickedDelete(),
                }).children('Delete'),
              h.a
                .class(buttonVariants({ variant: 'ghost' }))
                .attr('href', AppRoute.MyPosts.href())
                .children('Back to my posts'),
            ),
      )
    },
  })
  .pipe(
    Component.provide(
      Layer.mergeAll(CreatePost.layer, SavePost.layer, ArchivePost.layer, DeleteDraft.layer).pipe(
        Layer.provide(Blog.layerHttp),
      ),
    ),
  )
