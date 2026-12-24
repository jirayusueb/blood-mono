# blood-mono

A personal blog: an HTTP API written in Blood, and a web app in Effect UI. Each app has its own `AGENTS.md`; read the
one for the code you change.

## Setup

- Node with npm, and Blood 0.0.21 in `~/.blood/bin`. To call `blood` itself: `export PATH="$HOME/.blood/bin:$PATH"`.
- `npm install` from this folder installs the web app's packages.
- Copy `.env.example` to `.env`, here and in `apps/web`, and fill it in.
- Run every command from this folder.

## Commands

```bash
npm run dev:server                                       # API on http://localhost:8080
npm run dev:web                                          # web on http://localhost:3000, in a second terminal

npm run typecheck --workspace apps/web                   # quick check, web
blood test -k <name> apps/server                         # quick check, server: only the tests that match

npm run build:web                                        # before a web change is done
blood check && blood lint && npm run check:contexts      # before a server change is done
```

Use the quick check while working. Run the full ones once, at the end.

## Code style

- Follow the code around the change before any general habit.
- A comment says only what the code can't: a reason, a trap, or a fact from outside. None that restates a name, and
  none at the top of a file to say what it is.
- Names say what a thing is for in the blog's own words, not its technical role.

## Structure

- `apps/server`: the API, domain-driven, one folder per bounded context.
- `apps/web`: the single-page app, in Feature-Sliced Design.
- `blood/`: a clone of the Blood compiler, for reference only. Never change it, commit it, or build from inside it.

The browser calls `/api/*`, which is forwarded to the API without that prefix. A production host must do the same.

## Permissions

Fine without asking: reading, editing, and every command above.

Ask first:
- committing or pushing;
- changing or deleting `blog.db`, which holds real writing. Try things out on a scratch database (`BLOG_DB`);
- adding a package, or giving one more access;
- changing an API path, a response field or an error name that clients already use.

Never write an email, a password or a token into the code, a log or an answer.

## This file

Keep rules here, not descriptions. Name folders and commands; leave out the names of files, functions and types, which
change with every pull request and can be read in the code. Change a line only when its rule changes.
