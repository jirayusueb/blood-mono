import { Schema } from 'effect'
import { Route } from 'effect/ui'

/** Print links with it, never by hand. */
export const AppRoute = Route.union({
  Home: Route.make('/', {
    search: { tag: Schema.optional(Schema.String) },
  }),
  Search: Route.make('/search', {
    search: { q: Schema.optional(Schema.String) },
  }),
  Post: Route.make('/posts/:slug', { params: { slug: Schema.String } }),
  SignIn: Route.make('/sign-in'),
  SignUp: Route.make('/sign-up'),
  MyPosts: Route.make('/me/posts'),
  NewPost: Route.make('/me/posts/new'),
  EditPost: Route.make('/me/posts/:id', { params: { id: Schema.FiniteFromString } }),
  NotFound: Route.make('/*'),
})
