---
name: Blog
description: A clean white personal blog that is nothing but its writing.
colors:
  ink: "#111827"
  ink-quiet: "#4b5563"
  ground: "#ffffff"
  ground-quiet: "#f3f5f9"
  ground-pointed: "#eef1f6"
  link-blue: "#2563eb"
  marker-blue: "#cfe0ff"
  on-blue: "#ffffff"
  hairline: "#dde2ea"
  field-line: "#8b94a3"
  fault-red: "#b91c1c"
  ink-dark: "#e7eaf0"
  ink-quiet-dark: "#a7b0be"
  ground-dark: "#12161d"
  ground-quiet-dark: "#1c232e"
  link-blue-dark: "#8ab4ff"
  button-blue-dark: "#2f6bea"
  tip-green: "#166534"
  diagram-1: "#00806a"
  diagram-2: "#b45309"
  diagram-3: "#7c3aed"
  diagram-4: "#5f6f00"
  diagram-5: "#be1a78"
  diagram-1-dark: "#2fa89a"
  diagram-2-dark: "#c98a2b"
  diagram-3-dark: "#a07be8"
  diagram-4-dark: "#86a83c"
  diagram-5-dark: "#dd6a9f"
  scrim: "rgb(8 12 20 / 0.5)"
  image-scrim: "rgb(8 12 20 / 0.92)"
typography:
  title:
    fontFamily: "Noto Sans Variable, Noto Sans Thai Variable, sans-serif"
    fontSize: "clamp(2rem, 1.5rem + 2.5vw, 2.75rem)"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  heading:
    fontFamily: "Noto Sans Variable, Noto Sans Thai Variable, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "-0.01em"
  # Below `##` and `###`, a post's headings step down by size: 1.125rem, 1rem, then Meta in Quiet Ink.
  subheading:
    fontFamily: "Noto Sans Variable, Noto Sans Thai Variable, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.4
  field:
    fontFamily: "Noto Sans Variable, Noto Sans Thai Variable, Noto Sans Fallback, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
  post:
    fontFamily: "Noto Sans Variable, Noto Sans Thai Variable, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.75
  body:
    fontFamily: "Noto Sans Variable, Noto Sans Thai Variable, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.7
  meta:
    fontFamily: "Noto Sans Variable, Noto Sans Thai Variable, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
  code:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, Noto Sans Thai Variable, monospace"
    fontSize: "0.875em"
    lineHeight: 1.6
rounded:
  sm: "4.8px"
  md: "6.4px"
  lg: "8px"
  xl: "11.2px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
  page: "64px"
components:
  button-primary:
    backgroundColor: "{colors.link-blue}"
    textColor: "{colors.on-blue}"
    typography: "{typography.meta}"
    rounded: "{rounded.lg}"
    padding: "0 16px"
    height: "40px"
  input:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "0 12px"
    height: "40px"
  input-fixed:
    backgroundColor: "{colors.ground-quiet}"
    textColor: "{colors.ink-quiet}"
  code-block:
    backgroundColor: "{colors.ground-quiet}"
    rounded: "{rounded.lg}"
    padding: "16px"
---

# Design System: Blog

## Overview

**Creative North Star: "The Plain Page"**

The page is the writing and very little else. A single 45rem column on white holds a list of titles or one post,
and the reader's eye has nowhere else to go. It is the conventional blog, made with care, not a new idea of one.

What earns trust here is steadiness. Nothing moves when it is pointed at, pressed or loaded; placeholders are as
tall as what replaces them; the header and tab bar hold still while the page behind them changes. The author's
pages use the same quiet parts, so writing a post looks like reading one.

The theme follows the reader's device. Dark is the same design on a blue-black ground, not a second one.

**Key Characteristics:**
- One column, no sidebar, no cards.
- One blue, and it means "you can press this".
- One family for two scripts: Noto Sans, with Noto Sans Thai for Thai.
- Fades only; nothing slides, lifts or bounces. Two exceptions, neither of which moves the text: a post's image grows
  from its place when it is opened, and a marker is drawn over the words a search found.

## Colors

Blue-grey ink on white, with a single blue.

### Primary
- **Link Blue** (`#2563eb`; dark `#8ab4ff` for text, `#2f6bea` under a white label): links, the main button, the focus
  ring and the
  current tab.
- **Marker Blue** (`#cfe0ff`; dark `#274277`): behind the words a search found, and nowhere else.

### Neutral
- **Ink** (`#111827`; dark `#e7eaf0`): titles and text.
- **Quiet Ink** (`#4b5563`; dark `#a7b0be`): dates, hints, menu links, placeholders. The faintest text allowed.
- **Ground** (`#ffffff`; dark `#12161d`) and **Quiet Ground** (`#f3f5f9`; dark `#1c232e`): the page, and code or a
  fixed field on it.
- **Hairline** (`#dde2ea`; dark `#2d3643`): between rows, and skeletons. **Field Line** (`#8b94a3`; dark `#6b7687`):
  around
  inputs, dark enough to see the field.
- **Scrim** (`rgb(8 12 20 / 0.5)` in both themes): over the page, behind a dialog. An enlarged image has
  a darker one, at 0.92.

### Status
- **Fault Red** (`#b91c1c`; dark `#ff9a94`): errors, always with words.
- Callouts have five hues of their own (`--note`, `--tip`, `--important`, `--warning`, `--caution`), as text and
  icon over a tint of the same (`--tint`: 8%, and 14% in the dark). Code is coloured by the `--shiki-token-*` variables.
- Five more tell apart the parts of a diagram (`--diagram-1` to `--diagram-5`: teal, amber, violet, olive, pink),
  always in
  that order. They were checked for colour blindness and hold 4.5:1 on the ground. None is blue.

### Named Rules
**The One Blue Rule.** Blue marks what can be pressed or what was just found. It never decorates.

## Typography

**Display, Body and Label Font:** Noto Sans (Noto Sans Thai for Thai letters, then a stretched Arial until they arrive)
**Mono Font:** the device's own (`ui-monospace`)

One family at a few clear sizes; weight does the rest. The fallback has Noto's proportions, so text doesn't
break anew when the font loads.

### Hierarchy
- **Title** (700, 2–2.75rem, 1.25, −0.025em): the page's one `h1`.
- **Heading** (700, 1.5rem, 1.4): a post's title in the list, and `##` in a post.
- **Subheading** (700, 1.25rem): `###` in a post.
- **Post** (400, 1.125rem, 1.75): what is read, in lines of 37rem at most.
- **Body** (400, 1.0625rem, 1.7): everything else, with menu links and rows.
- **Field** (400, 1rem): what is typed. Smaller, and a phone zooms in on it.
- **Meta** (400, 0.9375rem, 1.6): dates, tags, hints and button labels. Form labels are 0.875rem.

### Named Rules
**The Two Scripts Rule.** A post's own text always carries `lang`, and line heights stay at 1.25 or more, or Thai
vowels and tone marks are cut.

## Layout

One centred column, 45rem wide, with 1.5rem of side padding. Regions are 4rem apart (2.5rem on a phone), posts in
a list 2.5rem, a title and its date 0.25rem. Sign-in is a narrower column in the same place.

One breakpoint, 40rem. Below it the header keeps only the name, a tab bar takes the menu to the bottom of the
screen, and search fills the screen. Controls are 2.5rem high, and 2.75rem for a finger. Safe areas are respected.
Wide things in a post (tables, code, diagrams) scroll inside their own box, never the page. A table's columns are never
narrower than their longest word, and a faint shade at its side shows that there is more.

## Elevation & Depth

Flat. Depth comes from the ground's tint, not from shadow. Only what floats over the page has one: the search
panel, the dialogs that ask something, and the editor's menus.

## Shapes

Gently curved: 8px for buttons, fields, code and images; 11px for the search panel and the dialogs; full only for the
status of a
post. Rows are divided by a hairline, not boxed.

## Components

### Buttons
Solid and small, one main button to a view. Blue with a white 0.9375rem label; hovering darkens it by 12%, a press
a little more, and it keeps its size and place. While it works it stays focusable, and its label says what it is
doing. Other actions are outlined or plain text.

### Inputs
A visible label above, a hint below, a field line around, a transparent ground. Focus adds the blue ring; a fault
turns the line red, puts the reason beside it and moves focus there. A value that can no longer change is
read-only on Quiet Ground, so it can still be copied. Sign-in fields start with a Lucide icon, and the password
has a button to show it.

### Navigation
Plain words. The current one is Ink, the others Quiet Ink. On a phone, a bar of tabs with icon and word, and a line over
the current one. Nothing leads to sign-in: the author knows its address. The footer is one
line in Meta, hidden while a placeholder shows, so that it doesn't jump.

### Post list
A title, then its date and tags. The post itself also says how many minutes it takes to read. Tags
are blue text, not pills. Results of a search add two lines of excerpt.

### Search
A dialog of one fixed size over a dimmed page, opened by its button or ⌘K. Results replace a placeholder of their
own shape, and the found words are drawn over with Marker Blue.

### Markdown
In `post.css`, the same in a post and in the editor. Text runs to 37rem; code, tables, images and diagrams take the
whole column. Four distances make the rhythm: 1.25rem between blocks, 0.75rem inside one and under a heading, 0.5rem
between items of a list, and 3, 2.25 or 1.75rem over a heading by its rank.
- **Text:** links are underlined blue, struck words Quiet Ink, code in a line sits on Quiet Ground.
- **Lists:** indented 1.5rem. Each level has its own marker, in Quiet Ink: disc, circle, square; 1, a, i.
- **Quote:** indented, in Quiet Ink, with no line beside it.
- **Table:** Meta size with figures of one width. A Field Line under the heads, a hairline between rows, none after
  the last.
- **Rule:** a hairline with 3rem on either side.

### Diagrams
In `diagram.css`. No box around them. Shapes are neutral, with 4px corners and a Field Line, joined by lines in Quiet
Ink;
groups are a wash of Quiet Ground; words are always Ink. Notes in a drawing look like a Warning callout, a finished
task is grey, one in progress teal, a critical one Fault Red.
- A flowchart node can say what it is: `id:::note`, `tip`, `important`, `warning` or `caution` in the callouts' hues,
  and
  `quiet` for a dashed outline.
- A fill the author sets keeps its colour, with dark words on a light one in both themes. Behind a group it is thinned.
- The five tones are for identity only: branches, slices, series, the stops of a flow. Links between them are neutral.
  A sixth is neutral. A timeline has none, since
  its order says enough.
- A drawing is never shown at less than four fifths of its size. It scrolls instead.
- Its words are 16px, or 12 to 13px along an axis and on a bar.

### Code, callouts and diagram sources
A code block sits on Quiet Ground under a bar with its language and a copy button. A callout is a tinted box with
an icon and its name. A diagram's source is folded under it as text. A to-do is a hand-drawn 16px
box, blue when done. All of them look the same in a post and in the editor.

### Sound
A press on a button or link clicks, and the search field sounds like a keyboard. Both are quiet, and silent where the
device asks for reduced motion.

### Images
Pressing one shows it as large as the screen allows, at most twice its own size. A press anywhere, the close button or
Esc puts it back. An image that is a link stays a link. One that could not be loaded leaves a box on Quiet Ground, of
its size when that is known, that says so and gives its description. A small one has only the icon.

### Editor
The post as it will be read, inside one field. Tools appear when they are needed: `/` lists blocks, a selection
brings the format menu, a table its own row. "Edit as Markdown" swaps in the text itself. The hint
below says so when readers will see something else than the page editor shows. A table cell holds one line.

### Placeholders, empty and failed states
Skeletons in Hairline, as tall as what comes. They fade in after a moment, so a quick answer shows none, and pulse
slowly while they wait. An empty or failed state is a heading, one sentence and
one way on.

## Do's and Don'ts

### Do:
- **Do** use the tokens in `src/app/styles/global.css`, which hold both themes.
- **Do** keep text at 4.5:1 or better, Quiet Ink being the faintest.
- **Do** give everything that loads a placeholder, an empty state and a failure state.
- **Do** make every target at least 44px high for a finger (`tap-area` for links).
- **Do** turn animation off for reduced motion.

### Don't:
- **Don't** put content in cards, or add covers, avatars, counters or promotion.
- **Don't** move, scale or resize anything on hover, press or load.
- **Don't** put blue on anything that can't be pressed, apart from Marker Blue on found words.
- **Don't** put a coloured bar at the side of a box; a quote is indented, a callout tinted.
- **Don't** use a second typeface, gradient text or small capitals over headings.
