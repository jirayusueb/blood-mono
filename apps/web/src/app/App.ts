import { Effect, Layer, Schema } from 'effect'
import { AsyncResult } from 'effect/reactivity'
import { Command, Component, Head, Router, UiSchema, type View } from 'effect/ui'
import { Html, HtmlHead } from 'effect/ui/html'
import { HomePage } from '@/pages/home'
import { MyPostsPage } from '@/pages/my-posts'
import { PostPage } from '@/pages/post'
import { PostEditorPage } from '@/pages/post-editor'
import { SearchPage } from '@/pages/search'
import { SignInPage } from '@/pages/sign-in'
import { explain, PostsTag } from '@/shared/api'
import { Auth, CurrentUser, SessionTag, type User } from '@/shared/auth'
import { AppRoute } from '@/shared/config'
import { Button, buttonVariants } from '@/shared/ui/button'
import { ErrorAlert } from '@/shared/ui/error-alert'
import { Loading } from '@/shared/ui/loading'

const Message = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  ClickedSignOut: {},
  EndedSession: {},
  FailedSignOut: { reason: Schema.String },
})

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
            onSuccess: () => Message.EndedSession(),
            onFailure: (error) => Message.FailedSignOut({ reason: explain(error) }),
          }),
        )
    }),
  )
}

export const App = Html.component({
  name: 'App',
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({ route: AppRoute, error: Schema.NullOr(Schema.String) }),
  message: Message,
  queries: { user: { query: CurrentUser, args: () => ({}) } },
})
  .make({
    init: ($) => ({ route: $.props.route, error: null }),
    update: {
      ChangedRoute: (_, { route }) => ({ route, error: null }),
      ClickedSignOut: ($) => $.evolve({ error: null }).run(SignOut.make()),
      EndedSession: ($) => $.model,
      FailedSignOut: ($, { reason }) => $.evolve({ error: reason }),
    },
    subscriptions: ({ model }) => [
      Router.subscription(AppRoute, model.route, (route) => Message.ChangedRoute({ route })),
    ],
    head: () => [Head.titleTemplate((title) => `${title} · Blog`), HtmlHead.lang('en')],
    view: (h, { route, error }) => {
      const user = h.queries.user
      const key = AppRoute.printPath(route)

      const forAuthor = <R>(page: (user: User) => View.Content<typeof Message.Type, R>) =>
        AsyncResult.builder(user)
          .onInitial(() => Loading(h))
          .onErrorTag('ApiError', (error) => ErrorAlert(h, explain(error)))
          .onSuccess((signedIn, { waiting }) =>
            signedIn !== null
              ? page(signedIn)
              : waiting
                ? Loading(h)
                : h.section.class('flex flex-col items-start gap-4').children(
                    h.h1.class('text-2xl font-semibold').children('Sign in to write'),
                    h.p
                      .class('text-muted-foreground')
                      .children('Your posts are here once you are signed in.'),
                    h.a.class(buttonVariants()).attr('href', AppRoute.SignIn.href()).children('Sign in'),
                  ),
          )
          .orNull()

      return h.div.class('mx-auto flex min-h-dvh max-w-2xl flex-col gap-10 px-4 py-6').children(
        h.header.class('flex flex-wrap items-center justify-between gap-3').children(
          h.a.class('text-lg font-semibold').attr('href', AppRoute.Home.href()).children('Blog'),
          h.nav.class('flex flex-wrap items-center gap-1').attr('aria-label', 'Site').children(
            h.a
              .key('search')
              .class(buttonVariants({ variant: 'ghost' }))
              .attr('href', AppRoute.Search.href())
              .children('Search'),
            AsyncResult.isSuccess(user) &&
              (user.value === null
                ? h.a
                    .key('sign-in')
                    .class(buttonVariants({ variant: 'outline' }))
                    .attr('href', AppRoute.SignIn.href())
                    .children('Sign in')
                : [
                    h.span
                      .key('name')
                      .class('text-muted-foreground max-w-40 truncate px-2 text-sm')
                      .children(user.value.name),
                    h.a
                      .key('my-posts')
                      .class(buttonVariants({ variant: 'ghost' }))
                      .attr('href', AppRoute.MyPosts.href())
                      .children('My posts'),
                    Button(h, {
                      variant: 'ghost',
                      props: { disabled: h.isRunning(SignOut) },
                      onPress: Message.ClickedSignOut(),
                    })
                      .key('sign-out')
                      .children('Sign out'),
                  ]),
          ),
        ),
        error !== null && ErrorAlert(h, error),
        h.main.class('flex-1').children(
          AppRoute.match(route, {
            Home: (route) => HomePage(h, { key, props: { route } }),
            Search: (route) => SearchPage(h, { key, props: { route } }),
            Post: ({ params }) => PostPage(h, { key, props: { slug: params.slug } }),
            SignIn: () => SignInPage(h, { key, props: { isSignUp: false } }),
            SignUp: () => SignInPage(h, { key, props: { isSignUp: true } }),
            MyPosts: () =>
              forAuthor(({ id }) => MyPostsPage(h, { key: `${key}#${id}`, props: { authorId: id } })),
            NewPost: () =>
              forAuthor(({ id }) => PostEditorPage(h, { key: `${key}#${id}`, props: { id: null } })),
            EditPost: ({ params }) =>
              forAuthor(({ id }) => PostEditorPage(h, { key: `${key}#${id}`, props: { id: params.id } })),
            NotFound: () =>
              h.section.class('flex flex-col items-start gap-4').children(
                h.h1.class('text-2xl font-semibold').children('There is nothing here'),
                h.a
                  .class('underline underline-offset-4')
                  .attr('href', AppRoute.Home.href())
                  .children('Read the posts'),
              ),
          }),
        ),
      )
    },
  })
  .pipe(
    Component.provide(
      Layer.mergeAll(CurrentUser.layer, SignOut.layer).pipe(Layer.provide(Auth.layerHttp)),
    ),
  )
