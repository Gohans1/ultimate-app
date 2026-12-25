# `icons`

The fonts of the app and what is in them, without any screen.

- `fonts/`: Inter for text, once more with digits of equal width for numbers that change, JetBrains Mono for code, and the icons of Lucide as one font. All letters of Vietnamese are in every one of them.
- `Face` says which file is which. The window hands the files to `Runner.set_fonts`, the phone page names them in its styles.
- `Icon.Search.sign(16)` is the text that shows an icon in `Face.Icons`. Its line is 1.5 px thick at every size, like the stems of the letters beside it, or 2 px with `strong`. Every icon is in the font six times for that, because `pkg/ui` cannot draw a line thinner than the font has it.

An icon is only a sign for the eye: whoever draws one says in words what the button does.

`tools/fonts` makes the files.
