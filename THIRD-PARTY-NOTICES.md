# Third-party notices

All of these have to come with every copy of the app: this file, the texts in `licenses/` and the notices it points to.

## Unicode License V3

`core/js/unicode_data.blood` and `core/markdown/unicode_data.blood` are derived from the Unicode Character Database.
So are the classes of text direction in `vendor/ui/tokens/bidi.blood`, which came with Blood.
So are `apps/music/text/unicode_data.blood` and `collation_data.blood`; `apps/music/i18n/regions.blood` is from Unicode's CLDR.
Copyright © 1991-2026 Unicode, Inc. The full text is in [licenses/unicode.txt](licenses/unicode.txt) and has to come with every copy of the app.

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
- `apps/music/icons/data.blood` has drawings of Lucide 1.46, under the same licences: [apps/music/icons/LICENSE.lucide](apps/music/icons/LICENSE.lucide).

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

## ebur128 0.1.10 (MIT)

`apps/music/media/r128.blood`, which measures how loud a song is, follows [ebur128](https://github.com/sdroege/ebur128).
Copyright (c) 2011 Jan Kokemüller, copyright (c) 2020 Sebastian Dröge. The full text is in [licenses/ebur128.txt](licenses/ebur128.txt).

## ruido 0.2.8 (MIT)

`ui/cue`, the sounds of the interface, follows [ruido](https://github.com/AnaArsonist/ruido), commit `4bcc90e`: its layers, effects, themes and the names of its cues.
Copyright (c) 2026 ruido contributors. The full text is in [licenses/ruido.txt](licenses/ruido.txt).

## Lumen

`apps/lumen` is rewritten in Blood from [Lumen](https://github.com/williamzxng/lumen-studio-lighting), commit `e7b6bef`:
its shaders, the shapes of its equipment, its looks, lessons and texts, and how it behaves. MIT License, copyright © 2026
William Zeng. The full text is in [apps/lumen/LICENSE-lumen](apps/lumen/LICENSE-lumen).

Its plaster is shaded after the EON model: Jamie Portsmouth, Peter Kutz and Stephen Hill,
[EON: A Practical Energy-Preserving Rough Diffuse BRDF](https://jcgt.org/published/0014/01/06/), Journal of Computer
Graphics Techniques 14 (1), 2025. The formula came with Lumen's shader; nothing of the paper's text or pictures is here.

The bust in `apps/lumen/web/assets/models` and its smaller copy in `apps/lumen/web/assets/studio` were made by Lumen's author
from a scan of a plaster cast after Michelangelo's David, [KAS2232](https://open.smk.dk/en/artwork/image/KAS2232) of the
National Gallery of Denmark (SMK), which gives it to the public domain (CC0).

## three.js

The shaders for materials, lights, shadows, reflections and colour in `apps/lumen/scene/glsl`, and the way the shapes in
`apps/lumen/gear` and `apps/lumen/model` are cut into triangles, follow [three.js](https://threejs.org) 0.188.0. MIT
License, copyright © 2010-2026 three.js authors. The full text is in [apps/lumen/LICENSE-three](apps/lumen/LICENSE-three).

## meshoptimizer

The decoders of compressed vertices and corners in `apps/lumen/model` (`vertices.blood`, `triangles.blood`) follow the
reference decoder of [meshoptimizer](https://github.com/zeux/meshoptimizer), and the packed examples in its tests are from
the tests of meshoptimizer. MIT License, copyright © 2016-2026 Arseny Kapoulkine. The full text is in
[apps/lumen/LICENSE-meshoptimizer](apps/lumen/LICENSE-meshoptimizer).
