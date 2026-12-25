# notes.rules

What notes do, without a screen, a disk, a network or a clock. The PC and every client use the same rules, natively and
as WebAssembly. Time, random ids and the order of names come in as arguments.

A text is `[u16]`, as in `core/js`, with `\n` as its only line end.

## Where to start

- `note.blood`: `Note`, the open note. One function for each thing that can happen to it: typing, a write from the PC,
  undo, a mark, a conflict, a merge with other devices. Most callers need only this one.
- `file.blood`, `draft.blood`: saving, line ends, a lost answer, and what to do with unsaved text found on the device.
- `state.blood`, `sync.blood`: what the PC stores for a note besides its text, and how two devices' copies merge.

## The parts

- `history.blood`, `edit.blood`: undo steps. `marks.blood`: marks that find their place again.
- `changes.blood`: unread changes inside the text. `hunks.blood`: the same as a list. `review.blood`: moving read
  changes and own edits into the reviewed copy. `reading.blood`: what counts as read.
- `compare.blood`, `words.blood`: comparing by line and by word.
- `headings.blood`, `contents.blood`, `search.blood`, `lines.blood`, `position.blood`, `selection.blood`: places in a note.
- `words_search.blood`: finding words inside many notes; `Wanted.find_in` takes one note's text at a time, so a caller can
  show results as they come and stop between two notes.
- `path.blood`, `trail.blood`, `layout.blood`, `swipe.blood`: addresses, open columns and moving between them.
- `folder.blood`, `pins.blood`, `seen.blood`: lists, and the copies a device keeps.
- `timing.blood`: how long clients wait for what.

## Comparing texts takes a bounded time

Two texts with nothing in common take time that grows with the square of their length. The old app stopped after 1000 ms
for lines and 200 ms for words. Rules have no clock, so here a comparison may take a number of steps, `LINE_WORK` and
`WORD_WORK` in `changes.blood`: the result is then the same on every device, and the PC and a phone agree on what is
unread. Beyond it the same happens as in the old app: the note shows as replaced whole, or lines show whole.
`compare.blood` gives the very edit script of jsdiff 9.0.0, which the old app used; a different one would show the same
change at another place.

## The order of names

Nothing here sorts names: only the PC does. `Listing` comes sorted from it, and `Pins.rows` takes the sorted list as
`by_name`.
