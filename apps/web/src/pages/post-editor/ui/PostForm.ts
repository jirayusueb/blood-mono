import { Effect, Layer, Schema } from 'effect'
import { Command, Component, Router } from 'effect/ui'
import { Html, HtmlCommand, HtmlSubscription } from 'effect/ui/html'
import { Blog, OwnPost } from '@/shared/api'
import { AppRoute } from '@/shared/config'
import { shortcut } from '@/shared/lib/shortcut'
import { BringIntoView } from '@/shared/ui/bring-into-view'
import { Button } from '@/shared/ui/button'
import { ErrorAlert } from '@/shared/ui/error-alert'
import { PostStatus } from '@/shared/ui/post-status'
import { ArchivePost, CreatePost, DeleteDraft, SavePost } from '../api/change-post'
import { draftOf, fieldsOf, isUnsaved } from '../model/post-fields'
import {
  afterSave,
  isDraft,
  openedWith,
  PostFormModel,
  restored,
  savedNotice,
  typedIn,
  working,
} from '../model/post-form'
import { Message } from '../model/post-form-message'
import { AskDialog } from './ask-dialog'
import { FormActions, whileWorking } from './form-actions'
import { ContentField, fieldRefs, TextField } from './form-fields'

const Navigation = Router.navigable(AppRoute)

/** Publish and Archive take the same place, so the second press of a double click would undo the first. */
const Settle = Command.make('post-editor/Settle', { args: {} }, () =>
  Effect.as(Effect.sleep('700 millis'), Message.Settled()),
)

const addressHint = (post: OwnPost | null) => {
  if (post === null) return 'The end of the post’s link. Leave it empty to make one from the title.'
  return isDraft(post)
    ? 'The end of the post’s link. It is fixed once you publish.'
    : 'Fixed since the post was published, so shared links keep working.'
}

const CHANGED_ELSEWHERE =
  'This post was changed somewhere else since you opened it, and yours isn’t saved. Saving now replaces that version.'

/** Asks before what was typed is lost. */
export const PostForm = Html.component({
  name: 'PostForm',
  props: Schema.Struct({ post: Schema.NullOr(OwnPost) }),
  model: PostFormModel,
  message: Message,
  restore: restored,
})
  .make({
    init: ($) => openedWith($.props.post),
    onPropsChange: ({ post }) => (post === null ? undefined : Message.BroughtPost({ post })),
    update: {
      ChangedField: ($, { name, value }) =>
        $.set({
          ...$.model,
          [name]: value,
          isDiscarded: false,
          notice: null,
          ...($.model.fieldAtFault === name && { error: null, fieldAtFault: null }),
        }),
      SwitchedView: ($) =>
        $.evolve({
          showsMarkdown: !$.model.showsMarkdown,
          whyMarkdown: null,
          isEditorOpen: false,
          looksTheSameToReaders: true,
        }),
      OpenedEditor: ($) => $.evolve({ isEditorOpen: true }),
      ComparedWithReaders: ($, { isSame }) => $.evolve({ looksTheSameToReaders: isSame }),
      MissedEditor: ($) => $.evolve({ showsMarkdown: true, whyMarkdown: 'missing' }),
      FoundUnsafeMarkdown: ($) => $.evolve({ showsMarkdown: true, whyMarkdown: 'unsafe' }),
      SubmittedForm: ($) => {
        if ($.model.isBusy) return $.model
        const draft = draftOf($.model)
        const { post } = $.model
        return $.evolve(working).run(
          post === null ? CreatePost.make({ draft }) : SavePost.make({ id: post.id, draft, editedFrom: post.updated_at, publish: false }),
        )
      },
      ClickedPublish: ($) => {
        const { post } = $.model
        return post === null || $.model.isBusy || $.model.isSettling
          ? $.model
          : $.evolve(working).run(
              SavePost.make({ id: post.id, draft: draftOf($.model), editedFrom: post.updated_at, publish: true }),
            )
      },
      ClickedArchive: ($) => {
        const { post } = $.model
        return post === null || $.model.isBusy || $.model.isSettling
          ? $.model
          : $.evolve(working).run(ArchivePost.make({ id: post.id }))
      },
      ClickedDelete: ($) => $.evolve({ confirmingDelete: true }),
      CancelledDelete: ($) => $.evolve({ confirmingDelete: false }),
      ConfirmedDelete: ($) => {
        const { post } = $.model
        return post === null || $.model.isBusy ? $.model : $.evolve(working).run(DeleteDraft.make({ id: post.id }))
      },
      CreatedPost: ($, { post }) =>
        $.set({ ...afterSave($.model, post), isBusy: false, notice: savedNotice('Draft saved.', $.model, post) }).run(
          Router.patchSearch(
            AppRoute,
            AppRoute.NewPost({ search: {} }),
            { post: post.id },
            {
              mask: AppRoute.EditPost({ params: { id: post.id } }),
            },
          ).pipe(Command.asNoop),
        ),
      ChangedPost: ($, { post, notice }) => {
        const isSettling = post.status !== $.model.post?.status
        const next = $.set({
          ...afterSave($.model, post),
          isBusy: false,
          isSettling,
          notice: savedNotice(notice, $.model, post),
        })
        return isSettling ? next.run(Settle.make()) : next
      },
      Settled: ($) => $.evolve({ isSettling: false }),
      BroughtPost: ($, { post }) => {
        const { model } = $
        if (model.post !== null && Date.parse(post.updated_at) < Date.parse(model.post.updated_at)) return model
        const stored = fieldsOf(post)
        if (model.isBusy || !isUnsaved(stored, model.saved)) return $.evolve({ post })
        return isUnsaved(model, model.saved) && isUnsaved(model, stored)
          ? $.evolve({ post, saved: stored, error: CHANGED_ELSEWHERE, fieldAtFault: null })
          : $.set({
              ...model,
              ...stored,
              post,
              saved: stored,
              error: null,
              fieldAtFault: null,
              notice: 'This post was changed somewhere else. This is its newest version.',
            })
      },
      // Archiving saves nothing, so what was typed stays.
      ArchivedPost: ($, { post }) =>
        $.evolve({
          post,
          isBusy: false,
          isSettling: true,
          notice: 'Archived. Only you can see it now.',
          // The next save goes by this version, which may hold writing from elsewhere.
          error: isUnsaved(fieldsOf(post), $.model.saved) ? CHANGED_ELSEWHERE : null,
        }).run(Settle.make()),
      // With nothing left unsaved, leaving asks no question.
      DeletedPost: ($) => $.evolve({ saved: typedIn($.model) }).run(Navigation.MyPosts.replace().pipe(Command.asNoop)),
      TriedToLeave: ($, { attempt }) => $.evolve({ leaving: attempt }),
      ChoseToStay: ($) => $.evolve({ leaving: undefined }),
      ChoseToLeave: ($) =>
        $.model.leaving === undefined
          ? $.model
          : $.evolve({ isDiscarded: true, leaving: undefined }).run(
              Router.Retry.make({ attempt: $.model.leaving }).pipe(Command.asNoop),
            ),
      FailedChange: ($, { reason, field, saved }) => {
        const model = saved === null ? $.model : afterSave($.model, saved)
        // While it was being saved, a refresh may have brought a version from elsewhere.
        const stored = fieldsOf(model.post)
        const isBehind = isUnsaved(stored, model.saved) && isUnsaved(stored, model)
        const next = $.set({
          ...model,
          saved: stored,
          isBusy: false,
          error: isBehind ? `${reason} ${CHANGED_ELSEWHERE}` : reason,
          // Typing in a field at fault clears the message, which must stay while it warns of the other version.
          fieldAtFault: isBehind ? null : field,
          confirmingDelete: false,
        })
        // The page editor takes the focus by itself.
        return field === null || (field === 'content' && !$.model.showsMarkdown)
          ? next
          : next.run(
              field === 'content'
                ? HtmlCommand.focus(fieldRefs.content, () => Message.MovedFocus())
                : HtmlCommand.focus(fieldRefs[field], () => Message.MovedFocus()),
            )
      },
      MovedFocus: ($) => $.model,
    },
    subscriptions: ({ model }) => [
      HtmlSubscription.keySequences(shortcut('s', 'ห', Message.SubmittedForm())),
      !model.isDiscarded &&
        isUnsaved(model, model.saved) &&
        Router.blocked('post-form', (attempt) => Message.TriedToLeave({ attempt })),
    ],
    view: (h, model) => {
      const { post } = model
      const heldWhileWorking = whileWorking(model)

      return h.form
        .class('flex flex-col gap-6')
        .on('submit', Message.SubmittedForm())
        .children(
          post !== null &&
            h.div
              .key('status')
              .class('flex items-center gap-3')
              .children(
                PostStatus(h, post.status),
                post.status === 'published' &&
                  h.a
                    .class('inline-link text-meta tap-area whitespace-nowrap')
                    .attr('href', AppRoute.Post.href({ params: { slug: post.slug } }))
                    .children('Read it'),
              ),
          TextField(h, {
            model,
            name: 'title',
            label: 'Title',
            hint: 'Up to 200 characters.',
            placeholder: 'What is it called?',
            isRequired: true,
          }),
          TextField(h, {
            model,
            name: 'slug',
            label: 'Address',
            hint: addressHint(post),
            placeholder: post === null ? 'made-from-the-title' : '',
            isFixed: !isDraft(post),
          }),
          TextField(h, {
            model,
            name: 'tags',
            label: 'Tags',
            hint: 'Up to 10, separated by commas.',
            placeholder: 'reading, small web',
          }),
          ContentField(h, model),
          FormActions(h, model).key('actions'),
          // Below the buttons, so they stay put when a message shows.
          model.error !== null &&
            // A new message is a new element, so it is brought into view and read out too.
            h.div.key(model.error).id(h.id('error')).onMount(BringIntoView()).children(ErrorAlert(h, model.error)),
          h.p
            .key('notice')
            .attr('role', 'status')
            .class('save-notice text-meta')
            .children(model.notice !== null && h.span.children(model.notice)),
          AskDialog(h, {
            title: 'Delete this draft?',
            text: 'It can’t be brought back.',
            open: model.confirmingDelete,
            onCancel: Message.CancelledDelete(),
            actions: [
              Button(h, { props: heldWhileWorking, onPress: Message.CancelledDelete() }).children('Keep it'),
              Button(h, {
                variant: 'destructive',
                props: heldWhileWorking,
                onPress: Message.ConfirmedDelete(),
              }).children('Delete draft'),
            ],
          }).key('delete'),
          AskDialog(h, {
            title: 'Leave without saving?',
            text: 'What you wrote since the last save will be lost.',
            open: model.leaving !== undefined,
            onCancel: Message.ChoseToStay(),
            actions: [
              Button(h, { onPress: Message.ChoseToStay() }).children('Keep writing'),
              Button(h, { variant: 'outline', onPress: Message.ChoseToLeave() }).children('Leave'),
            ],
          }).key('leave'),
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
