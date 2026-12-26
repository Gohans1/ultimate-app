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

Helpers for views: `doc.part_at(place)` and `doc.part_at_line(line)` find a part, `part.path_at(place)` and
`part.path_at_line(line)` the innermost block in it, `doc.sections(text)`, with the text it was read from, the headings for a list of contents, and
`block.is_html_table()` tells tables made of tags from those made of `|`.

## What it reads

All that markdown-it 15.0.3 reads with the options of the old app, and in the same way: CommonMark, tables, `~~strike~~`,
addresses without signs, tasks. Further callouts, footnotes, `==highlight==`, mathematics, emoji by name, properties at
the start, and a few HTML tags (`tags.blood`, `details.blood`, `comments.blood`, `html_table.blood`); other HTML is text.
Diagrams are code blocks; `Code.language` names them. Where it differs from GitHub or needs a word:

- Mathematics in a line stands between two dollar signs, `$x^2$`. No letter or digit comes right before the opening one and
  none, nor a `{`, right after the closing one, and there is no space on the inside. Code between backticks always wins.
- `<details>`, `<table>` and block comments start and end on lines of their own, and may have blank lines inside.
  `<details>` in a quote is text. A `<summary>` has at most 4000 units.
- HTML tables: cells and the caption are read as Markdown with the tags of `mark_of`. Tags such as `<p>`, `<div>` and
  `<li>` begin a new line there and other tags are not shown. A table in a cell becomes words of the cell. What a table
  has no place for is left out: words between the cells, `<col>`, comments.
- The properties are at most 1000 lines, and callouts are never inside other blocks, as on GitHub.

## Safety

- No HTML goes through: a tag is one of the few known ones or it is text. Of its attributes only the known ones are kept.
- `Link.href` is `http:`, `https:`, `mailto:`, `tel:`, or a place without a scheme: a heading of the note or a file beside
  it. No path has a drive or an empty name in it, as in `/C:/x` and `.//server` (`allowed.blood`). All else is no link.
- `Image.source` is the same, or the picture itself: `data:image/` with `png`, `jpeg`, `gif`, `webp` or `avif` in
  base64. An SVG is refused. Such a source must never be opened as a link.
- Both are ASCII. Two things are left to the view: to keep places with `..` inside the folder of the notes, and to hold
  back pictures from the internet.
- `Colour` is a name, `#` with digits, or `rgb()`/`hsl()` with numbers, and nothing else that CSS knows.
- Nothing grows faster than the text: blocks deeper than 100 are left out, marks deeper than 100 are text, short table
  rows and merged cells have limits, a tag has at most 4000 units.

## Limits

- After an edit the whole outermost block around it is read again. In notes that is far below a millisecond, but a table
  or list of 200,000 units takes about 15 ms in WebAssembly for each letter.
- A tree takes much more memory than its text: a table of 1 MB takes about 60 MB in WebAssembly, prose about half.

## Origins

The rules follow markdown-it 15.0.3, linkify-it 6.1.0, mdurl 2.1.0, punycode.js and uc.micro 3.0.0, all under the MIT
License. The names of emoji are those of github/gemoji, also MIT. Their notices are in `NOTICES.md`.
`unicode_data.blood` comes from the Unicode Character Database.
