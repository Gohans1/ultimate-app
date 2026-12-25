# `ui/editor`

The note editor without any drawing: what is shown, where the caret is, and what each key does to the text. The window on the PC and the page on the phone both draw what is in `Editor.lines`.

- The text belongs to its owner, the note with its undo steps. Every function gets it as an argument, and nothing here keeps a copy.
- A key gives a `Put`: which part of the text to replace, with what, and where the caret goes. The owner puts it in, records the undo step and calls `Editor.follow`, which reads again only what is near. It says which lines are new, and only those have to be drawn again.
- Undo is a `Put` as well, so it goes the same way.
- Places are UTF-16 units of the note, in both views. A caret and the reading place so stay on their words when the view changes.

`line.blood` has what is drawn: a `Line` has fields (one, or one for each cell of a table), a field has runs. `source.blood` and `visual.blood` make the lines of the two views from the tree of `core/markdown`.

In the Visual view an empty paragraph is a pair of blank lines of the note, as Markdown has no other place for it. Words that would turn into a sign by an edit get a `\`, marks are closed and opened again where a paragraph is split, and a change that would silently delete a comment does nothing.
