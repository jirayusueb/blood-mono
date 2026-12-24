import { Layer, Schema } from 'effect'
import { AsyncResult } from 'effect/reactivity'
import { Component, UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Blog, explain, type FoundPost } from '@/shared/api'
import { AppRoute } from '@/shared/config'
import { formatDate } from '@/shared/lib/format-date'
import { Icon } from '@/shared/lib/icon'
import { SearchIcon, XIcon } from '@/shared/lib/icons'
import { lastKnown } from '@/shared/lib/last-known'
import { textLang } from '@/shared/lib/text-lang'
import { Appear, DrawMark } from '@/shared/ui/appear'
import { EmptyState } from '@/shared/ui/empty-state'
import { Input } from '@/shared/ui/input'
import { LoadFailure } from '@/shared/ui/LoadFailure'
import { LoadMore } from '@/shared/ui/load-more'
import { Placeholder } from '@/shared/ui/placeholder'
import { Skeleton } from '@/shared/ui/skeleton'
import { SearchPosts } from '../api/search-posts'
import { matchedParts } from '../model/matched-parts'
import { KeySounds } from './key-sounds'
import { SearchFocus } from './search-focus'

const Message = UiSchema.TaggedEnum({
  ChangedQuery: { value: Schema.String },
  ReachedEnd: {},
  AskedToClose: {},
  ClosedDialog: {},
})

const SearchDialogEvents = UiSchema.TaggedEnum({ RequestedClose: {} })

const Highlighted = <M>(h: Html.H<M>, text: string, query: string) =>
  matchedParts(text, query).map((part, index) =>
    index % 2 === 1 ? h.mark.key(`${index}`).class('found-word').onMount(DrawMark()).children(part) : part,
  )

/** Shaped like the results, so nothing moves when they arrive. */
const ResultsPlaceholder = <M>(h: Html.H<M>, count: number) =>
  Placeholder(
    h,
    h.div.class('flex flex-col gap-1').children(
      Array.from({ length: count }, (_, index) =>
        h.div
          .key(String(index))
          .class('flex flex-col gap-0.5 py-3')
          .children(
            Skeleton(h, { class: 'my-[0.2rem] h-[1.15rem] w-3/5' }),
            Skeleton(h, { class: 'my-1 h-4 w-full' }),
            Skeleton(h, { class: 'my-1 h-4 w-4/5' }),
            Skeleton(h, { class: 'my-[0.1875rem] h-3.5 w-36' }),
          ),
      ),
    ),
  )

/** Said to a screen reader when results change, as they do without it moving. */
const summary = (
  result: AsyncResult.AsyncResult<{ items: ReadonlyArray<unknown>; more: { _tag: string } }, unknown>,
  query: string,
) => {
  if (query === '' || !AsyncResult.isSuccess(result) || result.waiting) return ''
  const { items, more } = result.value
  if (items.length === 0) return 'No results'
  return `${items.length} ${items.length === 1 ? 'result' : 'results'}${more._tag === 'End' ? '' : ', more below'}`
}

export const SearchDialog = Html.component({
  name: 'SearchDialog',
  props: Schema.Struct({ open: Schema.Boolean }),
  model: Schema.Struct({ typed: Schema.String }),
  message: Message,
  events: SearchDialogEvents,
  queries: {
    posts: {
      query: SearchPosts,
      debounce: '300 millis',
      args: ({ model }) => {
        const query = model.typed.trim()
        return query === '' ? undefined : { query }
      },
    },
  },
})
  .make({
    init: () => ({ typed: '' }),
    update: {
      ChangedQuery: ($, { value }) => $.set({ typed: value }),
      ReachedEnd: ($) => $.loadMore('posts'),
      AskedToClose: ($) => $.emit(SearchDialogEvents.RequestedClose()),
      // It comes after every close. While `open` is still true, the browser closed it on its own.
      ClosedDialog: ($) => {
        const cleared = $.set({ typed: '' })
        return $.props.open ? cleared.emit(SearchDialogEvents.RequestedClose()) : cleared
      },
    },
    view: (h, { typed }) => {
      const query = typed.trim()
      const posts = lastKnown(h.queries.posts)

      const found = (items: ReadonlyArray<typeof FoundPost.Type>, waiting: boolean) => {
        if (items.length === 0) {
          return waiting
            ? ResultsPlaceholder(h, 4)
            : h.div(
                EmptyState(h, {
                  title: `No posts match “${query}”`,
                  text: 'Check the spelling, or try fewer words.',
                }),
              )
        }
        return h.ul.class('-mx-3 flex flex-col gap-1').children(
          items.map((post, index) =>
            h.li
              .key(post.slug)
              .onMount(Appear({ step: index }))
              .children(
                h.a
                  .class(
                    'hover:bg-accent focus-visible:bg-accent flex flex-col gap-0.5 rounded-lg px-3 py-3 focus-visible:-outline-offset-2',
                  )
                  .attr('href', AppRoute.Post.href({ params: { slug: post.slug } }))
                  .on('click', Message.AskedToClose())
                  .children(
                    h.span
                      .class('text-lg leading-snug font-semibold')
                      .attr('lang', textLang(post.title))
                      .children(Highlighted(h, post.title, query)),
                    post.excerpt !== '' &&
                      h.span
                        .class('text-meta line-clamp-2')
                        .attr('lang', textLang(post.excerpt))
                        .children(Highlighted(h, post.excerpt, query)),
                    h.time
                      .class('text-muted-foreground text-sm')
                      .attr('datetime', post.published_at)
                      .children(formatDate(post.published_at)),
                  ),
              ),
          ),
        )
      }

      const results = () =>
        AsyncResult.builder(posts)
          .onInitial(() => ResultsPlaceholder(h, 4))
          .onErrorTag('ApiError', (error, { waiting }) =>
            error.problem === 'bad-search'
              ? EmptyState(h, {
                  title: 'That cannot be searched for',
                  text: 'Type at least one letter or digit.',
                })
              : LoadFailure(h, { props: { reason: explain(error), isTrying: waiting } }),
          )
          .onSuccess(({ items, pages, more }, { waiting }) =>
            h.div
              .class('transition-opacity aria-busy:opacity-60')
              .attr('aria-busy', `${waiting}`)
              .children(
                found(items, waiting),
                LoadMore(h, {
                  more,
                  loadedPages: pages.length,
                  onReach: Message.ReachedEnd(),
                  placeholder: ResultsPlaceholder(h, 2),
                }),
              ),
          )
          .orNull()

      return h.dialog
        .class('search-dialog')
        .attr('aria-label', 'Search posts')
        .modal(h.props.open)
        .on('cancel', Message.AskedToClose())
        .on('close', Message.ClosedDialog())
        .onMount(SearchFocus())
        .children(
          h.div.class('search-scrim').attr('aria-hidden', 'true').on('click', Message.AskedToClose()),
          h.div.class('search-panel').children(
            h.p.class('sr-only').attr('role', 'status').children(summary(posts, query)),
            h.div.class('flex items-center gap-2 border-b p-3').children(
              h.div.class('field-with-icon flex-1').children(
                Icon(h, SearchIcon),
                Input(h, {
                  props: { value: typed },
                  onUpdate: ({ value }) => Message.ChangedQuery({ value }),
                })
                  .onMount(KeySounds())
                  .attrs({
                    // Not `search`: there, Escape would clear the field instead of closing the dialog.
                    type: 'text',
                    inputmode: 'search',
                    autofocus: '',
                    autocomplete: 'off',
                    enterkeyhint: 'search',
                    maxlength: '100',
                    placeholder: 'Search posts',
                    'aria-label': 'Search posts',
                  }),
              ),
              h.button
                .class(
                  'text-muted-foreground hover:text-link flex size-(--control-height) cursor-pointer items-center justify-center rounded-lg focus-visible:-outline-offset-2',
                )
                .attrs({ type: 'button', 'aria-label': 'Close search' })
                .on('click', Message.AskedToClose())
                .children(Icon(h, XIcon, { class: 'size-5' })),
            ),
            h.div.class('search-results').children(
              query === ''
                ? EmptyState(h, {
                    title: 'What are you looking for?',
                    text: 'A word from the title, a tag or the text is enough. Results show as you type.',
                  })
                : results(),
            ),
          ),
        )
    },
  })
  .pipe(Component.provide(SearchPosts.layer.pipe(Layer.provide(Blog.layerHttp))))
