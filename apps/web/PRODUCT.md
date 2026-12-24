# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **The author:** one person, who owns the blog. They write in Markdown, keep drafts, publish, archive, and come
  back to edit.
- **Readers:** anyone, without an account. They arrive to read a post, follow a tag, or search.

## Product Purpose

A personal blog. The author publishes their own writing; readers find it and read it comfortably. It works when a
post is easy to read from start to end and easy to find again.

## Operating Context

- Readers: a list of posts, one post, posts by tag, search.
- Author: sign in, a list of their own posts in every state, and an editor with fields for title, slug and
  tags, and the content edited as a page or as Markdown.

## Capabilities and Constraints

- A post is a draft, published or archived. The slug can change only in a draft, and only drafts can be deleted.
- Lists load more as the reader reaches the end; there are no page numbers.
- Search covers titles, tags and text, and marks the words it found. It also handles Thai.
- Posts are rendered from Markdown by the backend, which shows raw HTML as text. The web app adds what developers
  write with: coloured code with a copy button, Mermaid diagrams, callouts and sized images.
- Images come from links only; nothing can be uploaded.
- Single-page app in Effect UI and Tailwind 4, with shadcn components copied into `src/shared/ui`.
- One author, and no sign-up. The API makes the author's account when it starts, from its environment.
- **Undecided:** the blog's name. The interface says "Blog" as a placeholder.

## Brand Commitments

- The whole interface is in English, and so are most posts. Some posts may be in Thai, so titles, text, tags and
  search results must read well in both scripts.
- The logo is a white slab-serif "b" on a blue square (`public/logo.svg` and the icons beside it). No name exists yet.

## Evidence on Hand

There is no photo, bio or testimonial. Don't invent any.

## Product Principles

1. Reading comes first; everything around a post serves it.
2. It is one person's site, not a platform: no feeds, counters or social features it doesn't have.
3. Finding an old post is as easy as finding the newest.
4. The author's tools are plain and dependable; a post's state is always clear.
