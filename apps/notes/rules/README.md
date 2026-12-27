# notes.rules

What notes do, without a screen, a disk, a network or a clock. The PC and every client use the same rules, natively and
as WebAssembly. Time, random ids and the order of names come in as arguments.

A text is `[u16]`, as in `core/js`, with `\n` as its only line end.

## Where to start

- `note.blood`: `Note`, the open note. One function for each thing that can happen to it: typing, a write from the PC,
  undo, a mark, a conflict, a merge with other devices. Most callers need only this one.
- `file.blood`, `draft.blood`: saving, line ends, a lost answer, and what to do with unsaved text found on the device.
- `joining.blood`: the two texts of a conflict put together, in pieces, with the places to answer.
- `state.blood`, `sync.blood`: what the PC stores for a note besides its text, and how two devices' copies merge.

## A conflict

The PC refused a save, as it has a new text, `pc`:

    note.start_conflict(file.saved)
    let joining = note.join(pc)
    joining.answer(piece, .Mine)                 // for each open piece
    match note.save_joined(joining, pc, now) {
        .Done => {}                              // save the text on top of the PC's newest version, then `text_saved`
        .HasOpenPlaces => {}
        .IsOutdated => {}                        // one of the texts changed: `join` again
    }

`keep_mine` and `use_pc` end it without a joining. Look at `in_conflict` after each `undo`: right after an answer it brings
the conflict back, and then nothing may be saved without the person. Always give what the file has now: when that is only
the answer that was undone, the note takes the PC's text from before it.

## The parts

- Undo steps are in `core/edit`. `marks.blood`: marks that find their place again.
- `changes.blood`: unread changes inside the text. `hunks.blood`: the same as a list. `review.blood`: moving read
  changes and own edits into the reviewed copy. `reading.blood`: what counts as read.
- `compare.blood`, `words.blood`: comparing by line and by word.
- `contents.blood`, `search.blood`, `lines.blood`, `position.blood`, `selection.blood`: places in a note.
  The headings are `Document.sections` in `core/markdown`.
- `words_search.blood`: finding words inside many notes; `Wanted.find_in` takes one note's text at a time, so a caller can
  show results as they come and stop between two notes.
- `path.blood`, `trail.blood`: addresses and the folders on the way to them.
- `folder.blood`, `pins.blood`, `seen.blood`: lists, and the copies a device keeps.
- `timing.blood`: how long clients wait for what.

## Comparing texts takes a bounded time

Two texts with nothing in common take time that grows with the square of their length. The old app stopped after 1000 ms
for lines and 200 ms for words. Rules have no clock, so here a comparison may take a number of steps, `LINE_WORK` and
`WORD_WORK` in `changes.blood`: the result is then the same on every device, and the PC and a phone agree on what is
unread. Beyond it the same happens as in the old app: the note shows as replaced whole, or lines show whole.
`compare.blood` gives the very edit script of jsdiff 9.0.0, which the old app used; a different one would show the same
change at another place.

## The order of names and pins

Nothing here sorts names: only the PC does, and `Listing` comes sorted from it. Pins stand in the order the owner gave
them. A device sends a `PinChange`, never the whole list, so what two devices do at once both counts; the PC runs the same
`PinChange.apply` on its list.

## What is not lost, and what is

- Deleted or undone text that was typed here stays in the undo steps when another device's steps arrive without it: then
  those are dropped here. Otherwise the devices of the owner share their steps, so Undo there can take back what was
  typed here. A history has at most 100 steps and 200,000 characters.
- The steps go on when a program writes while the note is closed: its write becomes one step on top of them. For that a
  state knows the text of its steps, also while some of it is unread (`NoteState.text`).
- A new text from outside ends Redo, like typing does.
- Undo right after an answer to a conflict brings the conflict back, as long as the note stays open, and the PC's text stays
  in a step. Later the ordinary steps lead back through both texts. A note in conflict needs its `Draft` even when its text
  is the one last saved: the draft also has the common text, by which the two are joined after it was closed and opened
  again. The state of the PC does not tell it, for a state may arrive there without the text it was made for.
- The review and the steps go to the PC before the text. A device that has not seen the PC's newest text keeps its own
  ones until it has, or until `Note.text_saved` says that the PC took its text.
- A note has one history on the PC. Where the histories of two devices parted, the one that is sent last stays there; the
  other one stays on its device until the note is closed. Text that is only in the steps of that one goes with it, also
  what a program or an answer to a conflict took out. Steps that never were on the PC outlive closing (`Note.pending`).
