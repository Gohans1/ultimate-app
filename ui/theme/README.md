# `theme`

What the app looks like, as numbers and without any screen, the same for the window and the phone page.

- `gallery.blood`: the themes that come with the app. Flexoki Dark with a blue accent is shown from the first start.
- `theme.blood`: a theme is eight colours, and may name single tokens itself. `Theme.colours()` works out all 39 colours once, when a theme is chosen. Text gets 4.5:1 on every surface it can stand on, outlines and lamps 3:1: a colour that cannot be read is moved in lightness only, whoever made the theme. Only what a theme names itself can break that, such as a dark sidebar beside a light page. It is not refused: `Colours.moved` and `Colours.weak` say which colours it is about, `Colours.alive_looks_failed` that two of them can hardly be told apart, and the settings warn in words.
- `token.blood`: the names of all colours and what each is for.
- `file.blood`: a theme as a file with one `name = value` on each line.
- `choice.blood`: one theme for light, one for dark, and which is shown.
- `scale.blood`: every size, space, corner and time of the design, and the one spring. No piece writes a number of its own.
- `css.blood`: the same for the phone page, as custom properties.

The expected colours in `theme_tests.blood` come from the function of the design, not from this one.
