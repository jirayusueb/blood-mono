# blood-mono

A monorepo: a Blood backend + an Effect UI web app, organized as `apps/*`.

- **Blood compiler checkout:** `blood/` — the upstream `anomalyco/blood` clone. Not part of this
  workspace; its own `workspace.blood` governs it. Never build this repo's members from inside it.
- **Blood workspace root:** `workspace.blood` (`members: ["apps/server"]`). Blood grants live here,
  not in the member's manifest. Run `blood ...` from this root; build with
  `blood build blog_backend.main` (a bare `blood build` at a workspace root needs an entry).
- **Blood backend:** `apps/server` (package `blog_backend`) — HTTP API on :8080, SQLite persistence.
  Each folder of `contexts/` is one bounded context (`blog`, `users`, `auth`) in its own namespace
  (`blog_backend.<context>`), a vertical slice with dependencies pointing inward:
  - `domain/` — a rich model. Read and change `entities/` only through their methods
    (`post.publish(now)`), never their `priv` fields: Blood lets the same namespace reach those, so
    the compiler won't catch it. Business rules go here. Also `value_objects/`, `errors/` and
    `ports/` (services that adapters implement).
    `services/` holds domain services: plain functions for a rule no single entity can check, such as
    `ensure_slug_free`. Add one only for such a rule; what one entity can decide stays a method on it.
  - `application/` — `use_cases/`, one file each: load, call the entity, save. Only ports, no rules.
    They take an `XxxInput` and return an `XxxOutput`, never an entity; one that needs only an id or a
    token takes it plain.
    `services/` holds the steps several use cases share, such as `start_session`.
  - `infrastructure/` — `adapters/` (the only files with queries), `migrations/`, and `acl/`.
  - `presentation/http/` — routes and the error-to-problem mapping. It speaks `XxxRequest` and
    `XxxResponse`, and never touches an entity. `users` has none.
    What sits between a request and the routes is in its `middleware/` folder: the logging decorator,
    and in `auth` the session cookie and reading the token.
  - DTOs live in a `dto/` folder and mappers in a `mappers/` folder, one per file:
    `application/mappers` (entity → Output), `presentation/http/mappers` (Request → Input,
    Output → Response), `infrastructure/mappers` (row ↔ entity) and `infrastructure/acl/mappers`
    (another context's Output and errors → ours). A mapper is a method on what it converts:
    `request.to_input()`, `OwnPostOutput.of(post)`.
  - `layers.blood` — the context's wiring: a `bundle` (`Blog.Live`) of its layers. Blood has no IoC
    container; a port is a `service`, an adapter is a `layer` named `Service.Impl`.
- **Contexts never use each other's code.** One that needs another declares a port in its own terms,
  and an adapter in its `infrastructure/acl/` translates the other's use cases, models and errors:
  `auth` has `UserDirectory`, implemented by `UserDirectory.Users`; `blog` has `CurrentAuthor.Auth`
  and `AuthorDirectory.Users`. The compiler refuses another context's short names; `npm run
  check:contexts` refuses the full ones outside `acl/`. `shared/`, beside `contexts/`, is the
  exception; `shared/kernel/` holds the types that mean the same everywhere (`UserId`), laid out as
  `domain/` `application/` `infrastructure/` `presentation/` like a context's layers — `UserId` lives
  in `domain/`. Keep it tiny.
- **Errors:** raise them with `fails { XxxError }` and pass them on with `?`; keep `Result` (`try f()`)
  for tests and stored outcomes. In a `catch`, name the failure you expect and end with `_ => ?`; never
  swallow the rest with `_ =>`. Undo a half-done step with `errdefer`. Foreign errors are converted in
  `mappers/` (`BlogError.of_sql(e)`, `AuthError.of_users(e)`).
- **Names:** a repository has `add`, `find…`, `replace` and `remove`; an entity's method is what happens to
  it (`publish`, `change_slug`). A failure that is ours is `Internal { detail }` in every context's error.
  In `auth`, `cookie_token` is the token out of the cookie; elsewhere `cookie` is the whole header.
- **Comments:** only what the code can't say itself: a reason, a trap, or a fact from outside. No comment
  that restates a name or a signature, and none at the top of a file to say what it is.
- **API versions:** every path starts with `/v1`, set where `api.blood` mounts the contexts; the web app adds it
  in `api-client.ts`. New routes and new response fields stay in `/v1`. A change that breaks clients gets a
  `/v2` mount beside it, with its own routes and DTOs over the same use cases.
- **Paths:** posts are written at `/posts/{id}`, read by everyone at `/posts/{slug}`, and read by their author
  at `/me/posts`. A path belongs to the context that owns the data, so `/me/posts` is `blog`'s, not `users`'.
- **Error answers:** every one is RFC 9457 `application/problem+json`. A context names its problems in one
  file, `presentation/http/mappers/xxx_problem_mapper.blood`, with `blog_backend.shared.kernel.problem(409,
  "slug-taken", "…")`; a new error case only needs a line there. The context's decorator (`Blog.Logged`)
  answers with it, `ProblemAnswers` in `bootstrap/http/` covers what the router answers itself, and a 500 says
  nothing more. Clients depend on the names, so don't rename one.
- **Logging:** the port is Blood's own `std.Log`; `main.blood` provides `log.Stderr` (`LOG_LEVEL`,
  `LOG_FORMAT`). Contexts log through a decorator layer in `presentation/http/middleware/` that wraps
  their API and records why a call failed (`Blog.Logged`; it speaks HTTP DTOs, so it can't move to
  `infrastructure/`), so use cases stay free of it; the exception is a failure a use case deliberately
  doesn't return. `request_log.blood` writes one line per request. Never log an email, password,
  token, query string or body. Tests provide `std.Log.Null`, or `log.Ring` to read it.
- **Backend outside the contexts:** only `main.blood`, the composition root, sits at the top. `bootstrap/`
  holds what belongs to the program as a whole, in the namespace `blog_backend`: `bootstrap/http/`
  (`api.blood` mounts each context's routes, `web_edge.blood` is the CORS and origin (CSRF) guard,
  `problem_answers.blood`, `request_log.blood`), `bootstrap/settings.blood` (reads the environment) and
  `bootstrap/database/` (`migrations.blood` joins every context's migrations; `retired_migrations.blood`
  keeps those of removed contexts: `todos`, whose table and rows stay in the database). `tests/` holds
  the tests that run the whole backend. Database access is `pkg/sql` over `sql.sqlite`. To change the
  schema, append a migration in the context's `infrastructure/migrations/` with the next version free
  across all contexts; never edit one that has shipped (`sql.migrate` checks checksums).
- **Blog:** `Post` is the only aggregate: draft → published ⇄ archived. The slug is editable only in a
  draft, and only drafts can be deleted. Others' drafts and archived posts answer 404, like missing ones.
  Markdown is what is stored; `MarkdownRenderer.Md` makes the HTML on reading, and is what keeps scripts
  out of readers' browsers, so never turn on its `unsafe_html`.
- **Lists:** page every list that can grow by cursor, never by offset. The port takes a `PageRequest`
  and returns a `Page<T>` (`shared/kernel/domain/page.blood`); the adapter reads `rows_to_read()` rows
  after `start()`, sorted by the cursor's `sort_key` (a time, or a search score) and then the id. HTTP
  takes `?cursor=` and answers `next_cursor`, `null` on the last page. The web app reads it with
  `Query.InfiniteService` and ends the list with `LoadMore`.
- **Search:** `GET /v1/blog/search?q=&cursor=`, through the port `PostSearch`. Its adapter reads `post_search`, an
  FTS5 table of the public posts alone, which `PostRepository.Sql` rewrites in the same transaction as the
  post. Blood's FTS5 has no `trigram`, `bm25`, `snippet` or `OR`, so `search_text.blood` cuts Thai and other
  scripts without spaces into pairs of characters, and a post ranks by where the words are: title, tag, text.
  Changing how `search_text` or `plain_text` spells a post means rebuilding the table.
- **Queries:** the engine is Blood's own SQLite (`pkg/bsqlite`), not the C one, and has no `EXPLAIN`; a plan
  from the `sqlite3` tool says nothing about it, so time a query through the backend on a large scratch
  database. Known traps: an `ORDER BY` that names the primary key never uses an index, and joins and
  `IN` lists scan whole tables, so one read per row is faster. `post_page_rows.blood` shows the way.
- **Auth tables:** `users` (who someone is, owned by `users`), `accounts` (one row per way they sign in,
  shaped like Better Auth's: `provider_id`, `account_id`; a password is `credential`) and `sessions`, both
  owned by `auth`. In auth's code `Account` is that row's entity and `AuthUser` the person.
- **Auth:** the session token travels in the `HttpOnly` cookie `session_token` and nowhere else: no Bearer
  token, and no answer repeats it;
  the database keeps only its SHA-256. A sliding session lasts 7 days and starts over when a visit comes a day
  or more after the last renewal. Only `GET /auth/get-session` renews, because it can send the cookie anew;
  `session_of_request`, which other contexts use, must not. Environment: `WEB_ORIGINS` (comma-separated, default
  `http://localhost:3000`), `AUTH_COOKIE_DOMAIN` (set it to share the cookie between subdomains),
  `AUTH_COOKIE_SECURE` (default `true`; `npm run dev:server` sets `false`), `AUTH_COOKIE_SAME_SITE`
  (`lax`).
- **Backend tests:** beside the file they test, named after it (`slug_tests.blood` by `slug.blood`); one
  that covers several files sits in the folder they share. Only whole-backend tests go in `tests/`.
- **Backend checks:** inner loop `blood test -k name apps/server`; finish gate
  `blood check && blood lint && npm run check:contexts`.
- **Web:** `apps/web` — an Effect UI single-page app (`effect/ui`, Vite 8, Tailwind 4), no React. Laid
  out as Feature-Sliced Design: `src/app` (entry, global styles) → `src/pages/<page>` (`ui`, `model`,
  `api`, public `index.ts`) → `src/shared`. Import only from lower layers, with the `@/` alias; add
  `features`/`entities` only when several pages share the code.
  - `src/app/App.ts` holds the route and the signed-in user, and lets only signed-in users into the
    author's pages. Print links with `AppRoute` (`src/shared/config`), never by hand.
  - `src/shared/api` has the blog endpoints, `src/shared/auth` the session. An `ApiError` has the
    backend's problem name and its text; a page that knows better says so with
    `explain(error, { 'slug-taken': '…' })`.
  - Queries that show posts carry `PostsTag`, and commands that change one invalidate it.
  - `src/shared/ui` and `src/shared/lib` hold shadcn components for Effect UI, copied in by
    `npx shadcn@latest add @shadcn-effect/<name>` (run in `apps/web`); leave those files as they come.
    `error-alert`, `load-more`, `loading`, `tag-links` and `format-date` are ours.
  - The browser calls `/api/*`, which Vite's dev and preview servers forward to the Blood backend
    (`BLOG_API_URL` overrides the origin). A production host must forward `/api` the same way.
  - `effect/ui` is experimental: read `node_modules/effect/ai-docs/src/90_ui` before writing UI.
- **npm workspaces:** root `package.json` (`workspaces: ["apps/web"]`). Run npm commands from the
  root; the web app's deps hoist to the root `node_modules`.
- **Run both:** `npm run dev:server` and `npm run dev:web` in separate terminals, then open
  http://localhost:3000.
- **Runtime data:** `blog.db` (SQLite; `BLOG_DB` overrides the path) is created in the working
  directory — the repo root when started via `npm run dev:server` — and is git-ignored.
