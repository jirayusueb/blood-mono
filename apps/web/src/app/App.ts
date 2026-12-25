import { Effect, Layer, Schema } from 'effect'
import { AsyncResult } from 'effect/reactivity'
import { Command, Component, Head, Router, UiSchema, type View } from 'effect/ui'
import { Html, HtmlHead, HtmlSubscription } from 'effect/ui/html'
import { SearchDialog } from '@/features/search-posts'
import { HomePage } from '@/pages/home'
import { MyPostsPage, MyPostsPlaceholder } from '@/pages/my-posts'
import { PostPage } from '@/pages/post'
import { PostEditorPage, PostEditorPlaceholder } from '@/pages/post-editor'
import { SignInPage } from '@/pages/sign-in'
import { explain, PostsTag } from '@/shared/api'
import { Auth, CurrentUser, SessionTag, User, wasSignedIn } from '@/shared/auth'
import { AppRoute } from '@/shared/config'
import { lastKnown } from '@/shared/lib/last-known'
import { shortcut } from '@/shared/lib/shortcut'
import { EmptyPage } from '@/shared/ui/empty-state'
import { ErrorAlert } from '@/shared/ui/error-alert'
import { FocusNewPage } from './focus-new-page'
import { ForAuthor } from './for-author'
import { SiteFooter } from './layout/site-footer'
import { SiteHeader } from './layout/site-header'
import { TabBar } from './layout/tab-bar'

const Message = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  OpenedSearch: {},
  ClosedSearch: {},
  SawUser: { user: User },
  SawNobody: {},
  SignedIn: {},
  ClickedSignOut: {},
  StayedOnPage: {},
  LeftPage: {},
  SignedOut: {},
  FailedSignOut: { reason: Schema.String },
})

const Navigation = Router.navigable(AppRoute)

class SignOut extends Command.Service<SignOut>()('app/SignOut', {
  success: Message,
  invalidates: () => [SessionTag, PostsTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const auth = yield* Auth
      return () =>
        auth.signOut.pipe(
          Effect.match({
            onSuccess: () => Message.SignedOut(),
            onFailure: (error) => Message.FailedSignOut({ reason: explain(error) }),
          }),
        )
    }),
  )
}

const isForAuthor = ({ _tag }: typeof AppRoute.Type) => _tag === 'MyPosts' || _tag === 'NewPost' || _tag === 'EditPost'

const onBlog = (title: string) => `${title} · Blog`

/** For a page that doesn't name itself, or not yet: an author's page waits until it is known who is signed in. */
const titleOf = (
  route: typeof AppRoute.Type,
  hasAuthor: boolean,
  isExpected: boolean,
  user: AsyncResult.AsyncResult<User | null, unknown>,
) => {
  if (route._tag === 'NotFound') return 'Page not found'
  if (!isForAuthor(route) || hasAuthor) return 'Posts'
  if (AsyncResult.isFailure(user)) return 'Could not be loaded'
  return AsyncResult.isSuccess(user) && !(user.waiting && isExpected) ? 'Sign in to write' : 'My posts'
}

export const App = Html.component({
  name: 'App',
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({
    route: AppRoute,
    searching: Schema.Boolean,
    /** Who was last signed in. It outlives a session that ends by itself, so that nothing unsaved is lost. */
    author: Schema.NullOr(User),
    error: Schema.NullOr(Schema.String),
    /** The guess until the server says who this is, so that the tabs and the page keep their places. */
    wasSignedIn: Schema.Boolean,
  }),
  message: Message,
  queries: {
    user: {
      query: CurrentUser,
      args: () => ({}),
      onChange: (result) => {
        if (!AsyncResult.isSuccess(result) || result.waiting) return undefined
        return result.value === null ? Message.SawNobody() : Message.SawUser({ user: result.value })
      },
    },
  },
})
  .make({
    init: ($) => ({
      route: $.props.route,
      searching: false,
      author: null,
      error: null,
      wasSignedIn: Effect.runSync(wasSignedIn),
    }),
    update: {
      ChangedRoute: ($, { route }) => {
        const next = $.evolve({ route, searching: false, error: null })
        return AppRoute.printPath(route) === AppRoute.printPath($.model.route) ? next : next.viewTransition()
      },
      OpenedSearch: ($) => $.evolve({ searching: true }),
      ClosedSearch: ($) => $.evolve({ searching: false }),
      SawUser: ($, { user }) => $.evolve({ author: user, wasSignedIn: true }),
      SawNobody: ($) => $.evolve({ wasSignedIn: false }),
      SignedIn: ($) => $.evolve({ wasSignedIn: true }),
      // Leaving first lets a page with unsaved writing ask about it.
      ClickedSignOut: ($) =>
        $.run(
          Navigation.Home.push().pipe(
            Command.map((outcome) => (outcome === 'blocked' ? Message.StayedOnPage() : Message.LeftPage())),
          ),
        ),
      StayedOnPage: ($) => $.model,
      LeftPage: ($) => $.evolve({ error: null }).run(SignOut.make()),
      SignedOut: ($) => $.evolve({ author: null }),
      FailedSignOut: ($, { reason }) => $.evolve({ error: reason }),
    },
    subscriptions: ({ model, queries }) => [
      Router.subscription(AppRoute, model.route, (route) => Message.ChangedRoute({ route })),
      // An author's page is only a placeholder until then, too short to scroll back to where the reader was.
      isForAuthor(model.route) && model.author === null && AsyncResult.isInitial(queries.user) && Router.unsettled,
      HtmlSubscription.keySequences(shortcut('k', 'า', Message.OpenedSearch())),
    ],
    head: ({ model: { route, author, wasSignedIn }, queries }) => [
      Head.titleTemplate(onBlog),
      HtmlHead.lang('en'),
      // The template is only for the pages that name themselves.
      Head.title(onBlog(titleOf(route, author !== null, wasSignedIn, lastKnown(queries.user)))),
    ],
    view: (h, { route, searching, author, error, wasSignedIn }) => {
      const user = h.queries.user
      const key = AppRoute.printPath(route)

      const forAuthor = <R>(
        placeholder: View.Content<typeof Message.Type>,
        page: (user: User) => View.Content<typeof Message.Type, R>,
      ) =>
        ForAuthor(h, {
          user: lastKnown(user),
          author,
          isExpected: wasSignedIn,
          isWriting: route._tag !== 'MyPosts',
          placeholder,
          page,
        })

      const allPosts = () =>
        h.a.class('inline-link tap-area').attr('href', AppRoute.Home.href()).children('See all posts')

      const crashed = () =>
        EmptyPage(h, {
          title: 'Something broke on this page',
          text: 'Nothing you published is lost. Reload the page, or go back to the posts.',
          action: allPosts(),
        })
      const result = lastKnown(user)
      const known = AsyncResult.isSuccess(result) ? result.value : undefined

      return h.div.class('page-frame mx-auto flex min-h-dvh max-w-[45rem] flex-col gap-10 sm:gap-16').children(
        SiteHeader(h, {
          route,
          user: known,
          signingOut: h.isRunning(SignOut),
          onSearch: Message.OpenedSearch(),
          onSignOut: Message.ClickedSignOut(),
        }),
        error !== null && ErrorAlert(h, error),
        h.main
          .class('flex-1 outline-none')
          .onMount(FocusNewPage({ path: key }))
          .children(
            AppRoute.match(route, {
              Home: (route) => HomePage(h, { key, fallback: crashed, props: { route } }),
              Post: ({ params }) => PostPage(h, { key, fallback: crashed, props: { slug: params.slug } }),
              SignIn: () => SignInPage(h, { key, fallback: crashed, onEmit: { SignedIn: () => Message.SignedIn() } }),
              MyPosts: () =>
                forAuthor(MyPostsPlaceholder(h), ({ id }) =>
                  MyPostsPage(h, { key: `${key}#${id}`, fallback: crashed, props: { authorId: id } }),
                ),
              NewPost: ({ search }) =>
                forAuthor(PostEditorPlaceholder(h, 'New post'), ({ id }) =>
                  PostEditorPage(h, { key: `${key}#${id}`, fallback: crashed, props: { id: search.post ?? null } }),
                ),
              EditPost: ({ params }) =>
                forAuthor(PostEditorPlaceholder(h, 'Edit post'), ({ id }) =>
                  PostEditorPage(h, { key: `${key}#${id}`, fallback: crashed, props: { id: params.id } }),
                ),
              NotFound: () =>
                EmptyPage(h, {
                  title: 'There is nothing here',
                  text: 'The address may be mistyped, or the page has moved.',
                  action: allPosts(),
                }),
            }),
          ),
        SiteFooter(h),
        TabBar(h, {
          route,
          isAuthor: known === undefined ? wasSignedIn : known !== null,
          searching,
          onSearch: Message.OpenedSearch(),
        }),
        SearchDialog(h, { props: { open: searching }, onEmit: { RequestedClose: () => Message.ClosedSearch() } }),
      )
    },
  })
  .pipe(Component.provide(Layer.mergeAll(CurrentUser.layer, SignOut.layer).pipe(Layer.provide(Auth.layerHttp))))
