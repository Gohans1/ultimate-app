# `kit`

The pieces every app is drawn with in the window. `ui/page` has the same ones, with the same names, for the phone.

- `Look` holds the colours of the chosen theme. It is made once and handed to every piece. `on_raised()` and `on_float()` are for what lies on another surface than the page, `unanswered()` for a page nobody answers.
- `Use` says whether a control can be used: `.Ready`, `.Off("why")`, `.Waiting("what for")`, `.Unanswered`. The words are read out, and shown when the pointer rests on it.
- `text.blood`: `text`, `line` (ends in "…"), `paragraph`, `icon`.
- `button.blood`, `switch.blood`, `segments.blood`, `slider.blood`: things to press. An icon button shows its name when the pointer rests (`tip.blood`).
- `field.blood`, `combo.blood`: one line of text, and a field that chooses among known names. `Combo` holds the state of the second.
- `menu.blood`: `menu_button` and `opens_menu` open one, `open_menu` and `in_menu` change its state, `menu` draws it.
- `dialog.blood`: questions. `notice.blood`: what was done, and what went wrong.
- `alarm.blood`: the alarms above the page, stacked in their order.
- `row.blood`: list rows, settings, value lists, crumbs, hairlines, short paths.
- `tabs.blood`, `note.blood`, `lamp.blood` (lamps, change bar, chips), `graph.blood` (graphs and lanes).
- `press.blood` is what all of them are pressed with, `motion.blood` how they come and go.

What every piece does:

- **No words of its own.** Whoever draws it gives all words, from the table of the languages. No piece looks up a language: the program starts in English, whatever Windows says, and the page takes the other one from the settings.
- **No numbers of its own** where the design names one: sizes, corners, spaces between things and times come from `ui/theme/scale.blood`. A space that only one piece knows may stand in it.
- **It has a name for a screen reader.** The part that is pressed is a button without letters, named and described; what is seen lies above it and is only drawn. For an icon button say what it does: "Close", not "Cross".
- **Colour never speaks alone.** There is always a shape, a sign or a word as well.
- **It works with the keyboard.** Segments and sliders are one stop for Tab and take the arrows. So is a line of tabs. In a list hang `steps` on every row and give all but one `Row.passed`.
- **It is still when nothing happens.** Only opacity, size and place move, as `theme.Motion` says.

One stack holds the whole window: `ui` lays out only what stands in the first node of a view, and gives everything beside it no size, without a word. First in it stands `alarms` with the page inside, last `menu`, `dialog` and `notices`, on layers of their own. These four are called on every frame, whether there is something or not: they have to know that they were away to come in.

## Nothing may be pressed that nobody aimed at

What is new under the pointer takes no press for 400 ms, and what leaves is only a picture. The pieces do that alone for what comes. For what appears because something else went, the window has to do one thing: at the start of its `draw`, take the look for everything from

    look.settled(mut v, menu.went + question.went + notices.dismissed + alarms.turns + combo.picked)

with the states it has. Keys count at once.

## Reduced motion

`Look.still` is the one switch: nothing travels or grows, everything fades in the same time. Leave `WindowSpec.motion` as it is, because `ui` would end the fades too, and with them the 400 ms.

The colours of the window itself follow the theme as well: open it `.Dark` or `.Light` by `Look.is_dark`, and change it with the theme.

## What the page does

The page moves the focus, a piece cannot. In the same update that

- opens a menu or gives it a message: `cmds.focus(...)` with what `open_menu` and `in_menu` answer;
- shows a question: `cmds.focus(question.first(id))`, where `id` is the dialog, and when it goes `cmds.focus(question.from)`;
- hands `.Open` or `.Pick` to a combo box: `cmds.focus(combo_text(id))`;
- chooses a tab: `cmds.focus(tab_at(id, at))`; goes to a row: `cmds.focus(row_press(id))`; wants something typed: `cmds.focus(field_text(id))`.

After every message for `Notices`, and after `say`: if `clock()` is `.Some(round)`, send `.Over(round)` after `theme.NOTICE_STAYS`.

An alarm is one `Status` with an `alarm` that nobody has dismissed. It shows up to three of its `offers`, the one that changes least as the main button, and "Dismiss" where nothing else ends it; a status without an alarm shows the first two. The question of an agent, a phone or the command line comes from `app.asks`: its phone, subject and input go into `Alarm.named`, never into the title. An offer with `at_computer`, such as "Always allow", stands in the window and is left out on the phone. Say an alarm to screen readers once, when it comes, with `Window.a11y_announce`; the number in it is not said.

Write `Msg: std.Storable` on a function that is generic over the messages. Without it the compiler takes every message for a borrow of what stood beside it, and refuses the page far away from the cause.

`programs/gallery` draws all of it into pictures.
