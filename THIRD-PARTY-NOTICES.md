# Third-party notices

All of these have to come with every copy of the app: this file, the texts in `licenses/` and the notices it points to.

## Unicode License V3

`core/js/unicode_data.blood` and `core/markdown/unicode_data.blood` are derived from the Unicode Character Database.
So are the classes of text direction in `vendor/ui/tokens/bidi.blood`, which came with Blood.
Copyright © 1991-2026 Unicode, Inc. The full text is in [licenses/unicode.txt](licenses/unicode.txt).

## Blood 0.0.23 (MIT)

`vendor/ui` is the package `ui` of [Blood](https://github.com/anomalyco/blood). We have changed it;
[vendor/ui/PATCHES.md](vendor/ui/PATCHES.md) says what. Blood's standard library is compiled into the app as well, unchanged.
Copyright (c) 2026 Anomaly. The full text is in [licenses/blood.txt](licenses/blood.txt).

Its standard library and its package `image` hold work of others: Żmij, Dragonbox, FDLIBM, musl, Zstandard, libdeflate, image-rs and data of Unicode.
Blood's own notices for them, with their licences, are in [licenses/blood-std.md](licenses/blood-std.md).

## Fonts and icons

In `ui/icons/fonts`, cut down to the letters and signs the app needs. The texts have to come with every copy of the app.

- `text*.ttf` and `numbers*.ttf` are Inter 4.1, Copyright (c) 2016 The Inter Project Authors, SIL Open Font License 1.1: [licenses/inter.txt](licenses/inter.txt).
- `code.ttf` is JetBrains Mono 2.304, Copyright 2020 The JetBrains Mono Project Authors, SIL Open Font License 1.1: [licenses/jetbrains-mono.txt](licenses/jetbrains-mono.txt).
- `icons.ttf` is made from the drawings of Lucide 0.460, ISC License, partly from Feather, MIT License: [licenses/lucide.txt](licenses/lucide.txt).

## Colours

The themes in `ui/theme/gallery.blood` use the colours of these palettes.

- Flexoki, Copyright (c) 2023 Steph Ango, MIT License: [licenses/flexoki.txt](licenses/flexoki.txt).
- GitHub's Primer, Catppuccin, Everforest, Dracula, Nord and Rosé Pine, MIT License, and Tokyo Night by Folke Lemaitre, Apache License 2.0, after the theme of Enkia: [licenses/themes.txt](licenses/themes.txt).
- Gruvbox by Pavel Pertsev, MIT/X11 as its readme says. Its repository has no text of the licence.

## jsdiff 9.0.0 (BSD 3-Clause)

`apps/notes/rules/compare.blood` and `apps/notes/rules/words.blood` follow [jsdiff](https://github.com/kpdecker/jsdiff).
Copyright (c) 2009-2015, Kevin Decker. The full text is in [licenses/jsdiff.txt](licenses/jsdiff.txt).

## markdown-it, linkify-it, mdurl, punycode.js, uc.micro and gemoji (MIT)

`core/markdown` follows them. Their notices are in [core/markdown/NOTICES.md](core/markdown/NOTICES.md).
