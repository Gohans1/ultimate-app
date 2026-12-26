# `kit`

The pieces every app is drawn with in the window. `ui/page` has the same ones, with the same names, for the phone.

- `Look` holds the colours of the chosen theme. It is made once and handed to every piece. `on_raised()` and `on_float()` are for what lies on another surface than the page, `unanswered()` for a page nobody answers.
- `Use` says whether a control can be used: `.Ready`, `.Off("why")`, `.Unanswered`.
- `text.blood`: `text`, `line` (ends in "…"), `paragraph`, `icon`.
- `button.blood`, `switch.blood`, `segments.blood`, `slider.blood`: things to press. An icon button shows its name when the pointer rests (`tip.blood`).
- `field.blood`, `combo.blood`: one line of text, and a field that chooses among known names. `Combo` holds the state of the second.
- `menu.blood`: `Menu` is an open menu, `menu_button` and `opens_menu` open one, `menu` draws it.
- `dialog.blood`: questions and notices.
- `row.blood`: list rows, settings, value lists, crumbs, hairlines, short paths.
- `tabs.blood`, `note.blood`, `lamp.blood` (lamps, change bar, chips), `graph.blood` (graphs and lanes).

What every piece does:

- **No words of its own.** Whoever draws it gives all words, from the table of the languages.
- **It has a name for a screen reader.** The part that is pressed is a button without letters, named and described; what is seen lies above it and is only drawn. For an icon button say what it does: "Close", not "Cross".
- **Colour never speaks alone.** There is always a shape, a sign or a word as well.
- **It works with the keyboard.** Segments and sliders are one stop for Tab and take the arrows. Tabs are one stop each, because `ui` has no other way; the arrows work there too.
- **It is still when nothing happens.** Only opacity and place move, by the springs of `theme.Motion`.

Menus, dialogs and notices are drawn last and at the top of the page, on layers of their own. `dialog` and `notice` are called on every frame, with `.None` while there is nothing: they have to know that they were away to come in.

Write `Msg: std.Storable` on a function that is generic over the messages. Without it the compiler takes every message for a borrow of what stood beside it, and refuses the page far away from the cause.

`programs/gallery` draws all of it into pictures.
