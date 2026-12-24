---
version: 1
slug: "src-app-app-ts"
primary_target: "src/app/App.ts"
related_targets: []
---

# Reader and author pages

Scope: every page of the web app. Mode: read (home, post, search); operate (sign-in, my posts, editor).
Audience: readers of a personal blog, and its one author. Job: pick a post, read it, find it again.
Constraints: Bear Blog is the craft bar; English interface, some Thai posts; light by default, dark when the reader's device asks. The list API has no excerpts, so lists show title, date and tags only.

## Direction contract

- **THESIS:** A clean white blog that is nothing but its writing. Refuses cards, covers, avatars and promotion.
- **OWN-WORLD:** White ground, near-black blue-grey ink, one link blue used only for what can be pressed. Noto Sans and Noto Sans Thai throughout. No boxes around content.
- **STORY:** The reader sees the titles at once, opens one, reads it in a calm column, follows a tag or searches for more.
- **FIRST VIEWPORT:** A 45rem column. Logo and site name left, plain text menu beside them, search among it as a button that opens a dialog, the author's links at the right; the 2.75rem heading "Posts"; then titles at 1.5rem, each over one line with its date and blue tags.
- **FORM:** The category standard, chosen by the user on the decision page over the assigned direction (list position 3). seed:4f13d2c80afeb46d
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
