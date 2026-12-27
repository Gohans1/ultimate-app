# `ui/editor`

The note editor without any drawing: what is shown, where the caret is, and what each key does to the text. The window on the PC and the page on the phone both draw what is in `Editor.lines`.

- The text belongs to its owner, the note with its undo steps. Every function gets it as an argument, and nothing here keeps a copy.
- A key gives a `Put`: which part of the text to replace, with what, and what is selected afterwards. The owner calls `Editor.apply`, which gives the new text and says which lines are new; only those have to be drawn again. The owner keeps the text and records the undo step.
- After an undo or redo the owner calls `Editor.turn_back`. An undo selects again what was selected before the change. After a change from elsewhere, such as another device, it calls `Editor.follow`.
- Places are UTF-16 units of the note, in both views. A caret and the reading place so stay on their words when the view changes.

`line.blood` has what is drawn: a `Line` has fields (one, or one for each cell of a table), a field has runs. `source.blood` and `visual.blood` make the lines of the two views from the tree of `core/markdown`.

## No key damages a note

An edit can be right by its letters and still change what the signs around it mean: words become a list, or the rest of the note turns into code. So in the Visual view a key says what it does for the person, a `Promise`: these words come to stand here, and all others read as before. `Editor.sure` (`check.blood`) reads the part of the note around the edit as it would be then, before the edit leaves this package. That is the parts that the edit touches and the next one on each side that shows something. If a sign is near that finds its other half anywhere in the note, such as `<!--`, `$$`, `<details>`, a `---` at the start or code without its last fence, all of the note is compared. If the promise is not kept, the next way to write the same thing is tried (`repairs.blood`): a `\` before a sign, a blank line, `*` or a tag in place of `_`, bars at both ends of a row, a blank beside a formula, `***` for a rule. If none keeps it, the `Put` does nothing and has `is_refused`. A letter between letters needs no check.

A pasted link target or footnote whose name is taken gets another, as the first of a name counts for all links.

A sign typed on purpose keeps its meaning: `# ` at the start of a line makes a heading, and a second `*` closes a mark. In a row of a table and below a line break (Shift and Return) it is only a sign, as it would change the rows above as well.

## Speed

A key should take less than 8 ms, one frame. In a note of many blocks it takes well under one, as only the blocks around the edit are read again. **A single list or table of 200,000 letters misses the goal**: it is one block, so every key reads all of it, and the check reads it again. There a letter took about 9 ms in the list and 22 in the table, a sign or Return 25 to 75. No shortcut goes past the check to make that faster.

## For the drawing

- A `Put` that changes nothing can still have to be drawn: if the browser has put words on the page that the note did not take, the line has to be drawn again from the note.
- An empty paragraph is a pair of blank lines of the note, as Markdown has no other place for it. `Field.room` says what has to come around the first words in such a place; typing does that by itself.
- A cell that the text does not have yet is shown empty. `Editor.enter_cell` writes it when somebody goes there.
- Return in the last row of a table makes a new one, and so do pasted cells that need more rows. A bar or `$$` typed in the Visual view stays a sign that one reads, so tables and formulas are made with the slash menu.
- Keep buffers for the text of a large note between edits: on Windows, making a text of more than 256 KB by adding to it is slow.
