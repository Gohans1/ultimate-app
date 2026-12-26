# edits

What changed in a text, and undo steps. For every editor and for the notes. The namespace is `edits`, because nearly
every caller has a variable named `edit`. No clock: the time in ms comes in as an argument.

- `edit.blood`: `Edit`, one replaced stretch; `Edit.between` two texts; `replace_range`.
- `history.blood`: `History`. `record` takes in the new text and makes a step or joins it to the last one: a burst of
  typing within a second becomes one step, other people's text never joins. `undo` and `redo` give the `Change` that the
  editor has to make. At most 100 steps and 200,000 characters are kept. A burst that is typed and deleted again leaves
  no step. `load` takes over a text with its stored steps, or changes nothing when one of them does not fit.

`Change` has a caret but no selection: the one from before an edit does not come back with Undo.

Text is `[u16]`, as in `core/js`. The limits and the joining are those of the old app, because its stored steps go on.
