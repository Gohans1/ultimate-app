# markdown

Reads a note's Markdown into a tree with places, for everything that draws or edits a rendered note. Never makes HTML.

    let doc = markdown.Document.new(text)                       // [u16], lines ending in \n
    let redrawn = doc.update(text, at, removed, added)          // after `removed` units at `at` became `added` others

## The tree

- `doc.parts`: the outermost blocks in order, each with `from` and `line`, its place in the whole text.
- `part.block`: a `Block` with its kind, the blocks inside it, or its text as `Piece`s.
- **All places in a block count from `part.from`**, and all lines from `part.line`. So an edit further up only moves
  `from` and `line`, and whatever a view keeps for a part stays right.

The pieces of a block follow each other without gaps, so they map both ways:

- `Text`: shown as it stands in the source, unit by unit.
- `Swapped`: the source `from..to` shows as another text, such as `&amp;` or an emoji by name. It is one thing: the
  caret goes before or behind it.
- `Hidden`, `Open`, `Close`: signs. A Visual editor shows them where the caret is, a Read view never.
- `SoftBreak`, `HardBreak`: the line break and all signs of the blocks around in the next line, such as `> `.
- `Image`, `Box`, `FootnoteMark`: one thing in the line.

`Open` and `Close` are always properly nested.

## After an edit

`update` reads again from the first part that the edit could have a say in, and stops where a part starts at the same
place as before. `Redrawn` says which parts were replaced and which others changed because a definition or footnote did.
Each part knows how far the text had a say in it (`reach`); reading marks every line it looks at with `Blocks.look`. A new
rule that looks ahead has to do that too, or an edit there will be missed. `edits_agree` in the comparison finds such
mistakes: it reads anew after random edits and compares.

## What it reads

Exactly what markdown-it 15.0.3 reads with the options of the old app: CommonMark, tables, `~~strike~~`, addresses
without signs, tasks, and HTML as text. `Dialect.Original` stops there and is only for the comparison with it.

`Document.new` reads more: callouts, footnotes, `==highlight==`, mathematics between dollar signs, emoji by name,
properties at the start, and a few HTML tags (`tags.blood`, `details.blood`, `comments.blood`, `html_table.blood`).
Diagrams are code blocks; `Code.language` names them. Where it differs from GitHub:

- `<details>`, `<table>` and block comments start and end on lines of their own, and may have blank lines inside.
  `<details>` in a quote is text.
- Cells of an HTML table are read as Markdown with the tags of `mark_of`.
- The properties are at most 1000 lines, and callouts are never inside other blocks, as on GitHub.

## Safety

- No HTML goes through: a tag is one of the few known ones or it is text. Of its attributes only the known ones are kept.
- `Link.href` and `Image.source` have gone through `checked_target`: no `javascript:`, `vbscript:`, `file:` or `data:`
  except pictures. They are ASCII. Pictures from the internet are for the view to hold back.
- `Colour` is a name, `#` with digits, or `rgb()`/`hsl()` with numbers, and nothing else that CSS knows.
- Nothing grows faster than the text: blocks deeper than 100 are left out, marks deeper than 100 are text, short table
  rows and merged cells have limits.

## Origins

The rules follow markdown-it 15.0.3, linkify-it 6.1.0, mdurl 2.1.0, punycode.js and uc.micro 3.0.0, all under the MIT
License. The names of emoji are those of github/gemoji, also MIT. Their notices are in `NOTICES.md`.
`unicode_data.blood` comes from the Unicode Character Database.
