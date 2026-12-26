# `kit`

The pieces every app is drawn with in the window. `ui/page` has the same ones, with the same names, for the phone.

- `Look` holds the colours of the chosen theme. It is made once and handed to every piece. `on_raised()` and `on_float()` are for what lies on another surface than the page, `unanswered()` for a page nobody answers.
- `Use` says whether a control can be used: `.Ready`, `.Off("why")`, `.Unanswered`.
- `text.blood`: `text`, `line` (ends in "…"), `paragraph`, `icon`.
- `button.blood`, `switch.blood`, `segments.blood`, `slider.blood`: things to press. An icon button shows its name when the pointer rests (`tip.blood`).
- `field.blood`, `combo.blood`: one line of text, and a field that chooses among known names. `Combo` holds the state of the second.
- `menu.blood`: `Menu` is an open menu, `menu_button` and `opens_menu` open one, `menu` draws it.
- `dialog.blood`: questions and notices.
- `alarm.blood`: the alarms above the page, stacked in their order.
- `row.blood`: list rows, settings, value lists, crumbs, hairlines, short paths.
- `tabs.blood`, `note.blood`, `lamp.blood` (lamps, change bar, chips), `graph.blood` (graphs and lanes).

What every piece does:

- **No words of its own.** Whoever draws it gives all words, from the table of the languages. No piece looks up a language: the program starts in English, whatever Windows says, and the page takes the other one from the settings.
- **It has a name for a screen reader.** The part that is pressed is a button without letters, named and described; what is seen lies above it and is only drawn. For an icon button say what it does: "Close", not "Cross".
- **Colour never speaks alone.** There is always a shape, a sign or a word as well.
- **It works with the keyboard.** Segments and sliders are one stop for Tab and take the arrows. Tabs are one stop each, because `ui` has no other way; the arrows work there too.
- **It is still when nothing happens.** Only opacity and place move, by the springs of `theme.Motion`.

One stack holds the whole window: `ui` lays out only what stands in the first node of a view, and gives everything beside it no size, without a word. Menus, dialogs and notices are drawn last in that stack, on layers of their own. `dialog`, `notice` and `alarms` are called on every frame, with nothing in them while there is nothing: they have to know that they were away to come in.

The page moves the focus, a piece cannot. In the same update that

- opens a question: `cmds.focus(question.first(id))`, where `id` is the dialog;
- closes a menu: `cmds.focus(menu.from)`;
- hands `.Open` or `.Pick` to a combo box: `cmds.focus(combo_text(id))`;
- chooses a tab: `cmds.focus(tab_at(id, at))`.

An alarm is one `Status` with an `alarm` that nobody has seen. Draw at most the first two of its `offers`, and "Seen". The question of an agent, a phone or the command line comes from `app.asks`: its phone, subject and input go into `Alarm.named`, never into the title. "Always allow" stands only in the window, the phone page has no such button. Say an alarm to screen readers once, when it comes, with `Window.a11y_announce`; the number in it is not said.

Write `Msg: std.Storable` on a function that is generic over the messages. Without it the compiler takes every message for a borrow of what stood beside it, and refuses the page far away from the cause.

`programs/gallery` draws all of it into pictures.
