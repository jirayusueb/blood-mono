# Web

The blog's single-page app: Effect UI, TypeScript, Vite, Tailwind. No React. Commands and permissions are in the root
`AGENTS.md`.

## Working with Effect UI

- It is experimental: read `node_modules/effect/ai-docs/src/90_ui` before writing UI, and don't write it from memory
  or as if it were React.
- Only the editor's Markdown has automated tests, so look at the page you changed: light and dark, at a phone's width,
  and with the keyboard alone.
- `VITE_SITE_URL` is the site's public address, which link previews need. Set it for production.

## Structure

Feature-Sliced Design: `app` → `pages` → `features` → `shared`. Import only from layers below, through the slice's
`index.ts`, with the `@/` alias. Code starts in the page that uses it, and moves down only when several pages share it.

shadcn's components are copied in and left as they come, so they can be updated. Restyle them in the global stylesheet.

A file in PascalCase holds an `Html.component`. All others, plain view functions too, are in kebab-case. A part of the
look that has many rules of its own, such as search or diagrams, has its own stylesheet.

## Rules

- Print links from the route definitions, never by hand.
- Data that is on the screen stays there when a refresh fails. What someone is writing must survive a failed request, an
  ended session and a careless click.
- A command that changes a post refreshes every query that shows posts.
- Heavy code (the editor, code colours, diagrams) loads only when it is needed. Readers never download the editor.
- The editor must give back the Markdown it was given. A new kind of block needs reading, writing, a test
  of both, and a look in the finished post.
- Say an error in words that help, beside the thing that caused it, and move the focus there.

## Design

`PRODUCT.md` says who it is for, and `DESIGN.md` how it looks. Read both before changing what is seen.

- The interface is in English. A post may be Thai, so mark its text with its language.
- Nothing moves on hover, on press or while loading. Animation only fades, but for the exceptions in `DESIGN.md`. It
  is off for reduced motion, as sounds are.
- Whatever loads has a placeholder of its own height, an empty state and a failure state.
- Icons are Lucide. Touch targets are at least 44px high.
