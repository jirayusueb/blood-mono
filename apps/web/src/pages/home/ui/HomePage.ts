import { Layer, Schema } from 'effect'
import { AsyncResult } from 'effect/reactivity'
import { Component, Head, Router, UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Blog, explain } from '@/shared/api'
import { AppRoute } from '@/shared/config'
import { lastKnown } from '@/shared/lib/last-known'
import { textLang } from '@/shared/lib/text-lang'
import { Appear } from '@/shared/ui/appear'
import { EmptyState } from '@/shared/ui/empty-state'
import { LoadFailure } from '@/shared/ui/LoadFailure'
import { LoadMore } from '@/shared/ui/load-more'
import { Placeholder } from '@/shared/ui/placeholder'
import { PostMeta } from '@/shared/ui/post-meta'
import { Skeleton } from '@/shared/ui/skeleton'
import { ListPublishedPosts } from '../api/list-published-posts'

const Message = UiSchema.TaggedEnum({
  ReachedEnd: {},
})

const TITLE_WIDTHS = ['w-3/5', 'w-4/5', 'w-1/2', 'w-2/3', 'w-3/4', 'w-2/5']

/** As tall as the real list's items, so nothing moves when they arrive. */
const PostListPlaceholder = <M>(h: Html.H<M>, count = TITLE_WIDTHS.length) =>
  Placeholder(
    h,
    h.div.class('flex flex-col gap-10').children(
      TITLE_WIDTHS.slice(0, count).map((width) =>
        h.div
          .key(width)
          .class('flex flex-col gap-1')
          .children(Skeleton(h, { class: `my-[0.3rem] h-6 ${width}` }), Skeleton(h, { class: 'my-1 h-4 w-44' })),
      ),
    ),
  )

const NO_POSTS = { title: 'Nothing published yet', text: 'The first post will show up here.' }
const NO_POSTS_TAGGED = {
  title: 'No posts have this tag',
  text: 'It may have been removed from the posts that had it.',
}

/** The tag lives in the URL only, so a link shows the same list. */
export const HomePage = Html.component({
  name: 'HomePage',
  props: Schema.Struct({ route: AppRoute.subset(['Home']) }),
  model: Schema.Null,
  message: Message,
  queries: {
    posts: {
      query: ListPublishedPosts,
      args: ({ props }) => ({ tag: props.route.search.tag }),
    },
  },
})
  .make({
    init: () => null,
    update: { ReachedEnd: ($) => $.loadMore('posts') },
    head: ({ props }) => [
      Head.title(props.route.search.tag === undefined ? 'Posts' : `Posts tagged ${props.route.search.tag}`),
    ],
    // A list still on its way is too short to scroll back to where the reader was.
    subscriptions: ({ queries }) => [AsyncResult.isInitial(queries.posts) && Router.unsettled],
    view: (h) => {
      const { tag } = h.props.route.search

      return h.section.class('flex flex-col gap-10').children(
        h.div
          .class('flex flex-col items-start gap-x-4 gap-y-1 sm:flex-row sm:flex-wrap sm:items-baseline')
          .children(
            h.h1
              .class('text-title')
              .children(
                tag === undefined ? 'Posts' : ['Posts tagged ', h.span.attr('lang', textLang(tag)).children(tag)],
              ),
            tag !== undefined &&
              h.a.class('inline-link text-meta tap-area').attr('href', AppRoute.Home.href()).children('Show all posts'),
          ),
        AsyncResult.builder(lastKnown(h.queries.posts))
          .onInitial(() => PostListPlaceholder(h))
          .onErrorTag('ApiError', (error, { waiting }) =>
            error.problem === 'bad-tags'
              ? EmptyState(h, {
                  title: 'That is not a tag',
                  text: 'No post can have a tag like this one.',
                })
              : LoadFailure(h, { props: { reason: explain(error), isTrying: waiting } }),
          )
          .onSuccess(({ items, pages, more }) =>
            h.div.class('flex flex-col gap-10').children(
              items.length === 0
                ? EmptyState(h, tag === undefined ? NO_POSTS : NO_POSTS_TAGGED)
                : h.ul.class('flex flex-col gap-10').children(
                    items.map((post, index) =>
                      h.li
                        .key(post.slug)
                        .class('flex flex-col gap-1')
                        .onMount(Appear({ step: index }))
                        .children(
                          h.h2
                            .class('text-heading')
                            .attr('lang', textLang(post.title))
                            .children(
                              h.a
                                .class(
                                  'hover:text-link underline-offset-4 hover:underline pointer-coarse:-my-1.5 pointer-coarse:inline-block pointer-coarse:py-1.5',
                                )
                                .attr('href', AppRoute.Post.href({ params: { slug: post.slug } }))
                                .children(post.title),
                            ),
                          PostMeta(h, post),
                        ),
                    ),
                  ),
              LoadMore(h, {
                more,
                loadedPages: pages.length,
                onReach: Message.ReachedEnd(),
                placeholder: PostListPlaceholder(h, 2),
              }),
            ),
          )
          .orNull(),
      )
    },
  })
  .pipe(Component.provide(ListPublishedPosts.layer.pipe(Layer.provide(Blog.layerHttp))))
