# `icons`

The fonts of the app and what is in them, without any screen.

- `fonts/`: Inter for text, once more with digits of equal width for numbers that change, JetBrains Mono for code, and the icons of Lucide as one font. All letters of Vietnamese are in all of them but the last. `code.ttf` has no thin spaces and few signs beyond letters.
- `Face` says which file is which, `Letters.face` which one belongs to a weight. The window hands the files to `Runner.set_fonts`, the phone page names them in its styles (`font_css`).
- `Icon.Search.sign(.Window)` is the text that shows an icon in `Face.Icons`. `Stroke` says how thick its line is at every `Size`: like the stems of the letters beside it, or filled for the chosen one among places. Every icon is in the font 13 times for that, because `pkg/ui` cannot draw a line thinner than the font has it.

An icon is only a sign for the eye: whoever draws one says in words what the button does.

`tools/fonts` makes the files.
