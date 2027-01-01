# Server

The blog's HTTP API, in Blood with SQLite. Commands and permissions are in the root `AGENTS.md`.

## Working with Blood

- Run `blood` from the repository root, one command at a time.
- `blood guide list` shows the built-in documentation: syntax, traps, and the standard library's signatures. Trust it
  over memory; the language is young.
- What a direct dependency may access is granted by its `caps` in the package file; what that one's own dependencies
  may access, in the workspace file at the root.

## Structure

Each folder of `contexts/` is one bounded context with its own namespace, a vertical slice whose dependencies point
inward:

- `domain/`: entities, values and errors. Business rules live here, and know of no port.
- `application/`: use cases, one to a file in `usecases/`, each a type with an `execute`: load, call the entity,
  save. They depend on ports only, which are in `ports/`. What several use cases share is in `services/`.
- `infrastructure/`: `repositories/`, `adapters/` for the other ports, migrations, and `acl/`, the way to other
  contexts. The only place with queries.
- `presentation/`: routes, and what they take and answer.

`shared/kernel/` holds the few things that mean the same everywhere, in the same layers. Keep it tiny: no
entities, nothing only one context uses, and no port but the unit of work, which can span contexts. `bootstrap/` holds
what belongs to the program as a whole.

## Design rules

- Read and change an entity only through its methods. Blood lets the same namespace reach private fields, so the
  compiler won't stop you.
- Every entity has a `create`, for a new one, and a `restore`, for one read back from the store; only a repository and
  its mappers call `restore`.
- A rule that one entity can decide is a method on it. One that must ask a port, such as whether a name is free, is in
  the application's `services/`.
- Entities never leave the application layer: use cases return an Output, and take an Input as soon as they need more
  than one value. Routes speak Request and Response. DTOs and mappers have their own folders, one to a file.
- A context never uses another's code. It declares a port in its own terms, and an adapter in `acl/` translates, errors
  included, without touching the other's entities or infrastructure.
- Writes to several repositories that must all happen or none go in one `UnitOfWork.run` from the shared kernel, once
  the slow parts are done, with its work passed to each write.
- Deleting a post is an entity's method that marks it, never a `DELETE`. Every new query on posts leaves deleted ones
  out, and what was unique about one is free again.
- Each context has its own errors, and there are no error mappers: one that reaches a client is an `AppError`, which
  says its kind, name and message beside its variants. What can't be read in a request is an error of the
  presentation, not of the domain. Only the kernel says which kind gets which HTTP status.
- Raise errors with `fails` and pass them on with `?`. In a `catch`, name the failure you expect and pass on the
  rest; never swallow it. A foreign error, of a package or another context, becomes `Internal` where it is caught.
- Saving says which version was read, and is refused when the stored one is newer: apply the change to that one again.
- A repository adds, finds and replaces, and removes only what need not be kept, such as a session. An
  entity's method is named after what happens to it.

## HTTP

- Paths start with `/v1`, and new routes and fields stay there. A change that breaks clients gets a `/v2` beside it,
  over the same use cases.
- A path belongs to the context that owns the data.
- Every error answer is RFC 9457 `application/problem+json` with a name of its own. A 500 says nothing more. Only
  what the `http` package refuses before the API sees it, such as a body too large, is plain text and not logged.
- Page every list that can grow, by cursor, never by offset.
- Someone else's draft answers 404, as a missing one does.

## Database

- To change the schema, append a migration with the next version free across all contexts. Never edit one that has
  shipped: checksums are compared.
- The engine is Blood's own SQLite, not the C one, so a query plan from the `sqlite3` tool says nothing about it. Time
  queries through the API on a large scratch database.
- Known traps: ordering by the primary key uses no index, and joins and `IN` lists scan whole tables, so one read
  per row is faster.
- Full-text search has no trigrams and no `OR`, and Thai has no spaces between words. The search index is cut to
  suit both. A post is indexed when it is saved, so a change to how text is cut must come with a step that indexes
  the old posts again.

## Security

- The session token travels in an `HttpOnly` cookie and nowhere else, and the database keeps only its hash.
- Nothing here limits how often someone may try to sign in or search, and a broad search holds up other requests: in
  production the proxy in front must limit both, by address.
- Every wrong sign-in fails the same way and takes as long, so nothing tells which emails exist.
- The Markdown renderer is what keeps scripts out of readers' browsers: never let raw HTML through.
- Never log an email, a password, a token, a query string or a body. Each request is one line, written at the
  edge, which says why it failed; a route only reports its failure, and a use case logs nothing.

## Tests

- A test sits beside the file it tests and is named after it; fake ports that several share sit with the
  ports. Only tests of the whole API go in `tests/`.
- Use the in-memory database, the test clock and fake ports, never the real file or time.
- A new rule, error or route comes with its test.
