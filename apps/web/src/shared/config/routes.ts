import { Schema } from 'effect'
import { Route } from 'effect/ui'

/** Print links with it, never by hand. */
export const AppRoute = Route.union({
  Home: Route.make('/', {
    search: { tag: Schema.optional(Schema.String) },
  }),
  Post: Route.make('/posts/:slug', { params: { slug: Schema.String } }),
  SignIn: Route.make('/sign-in'),
  MyPosts: Route.make('/me/posts'),
  NewPost: Route.make('/me/posts/new', {
    // Once the first save has made the post. The page stays, with all that is typed in it, under the post's address.
    search: { post: Schema.optional(Schema.FiniteFromString) },
  }),
  EditPost: Route.make('/me/posts/:id', {
    params: { id: Schema.FiniteFromString },
  }),
  NotFound: Route.make('/*'),
})
