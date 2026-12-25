# Fonts

`build.py` makes everything in `ui/icons/fonts`, and `ui/icons/icon.blood`. It is needed only for another icon or a new version of a font.

Put these files in one folder, then run `python tools/fonts/build.py <folder>`:

- `Inter-Regular.ttf`, `-Medium`, `-SemiBold`, `-Italic` and `-SemiBoldItalic` from `extras/ttf` of [Inter 4.1](https://github.com/rsms/inter/releases/tag/v4.1).
- `JetBrainsMono-Regular.ttf` from `fonts/ttf` of [JetBrains Mono 2.304](https://github.com/JetBrains/JetBrainsMono/releases/tag/v2.304).
- `lucide/`: `LICENSE` and the folder `icons` of the npm package `lucide-static` 0.460, its files directly in `lucide`.

It needs Python with `fonttools` 4.67 and `skia-pathops` 0.9.

To add an icon, add its name to `icons.txt` in the right place of the alphabet. The numbers of all signs after it change, so `icon.blood` and `icons.ttf` always go into one commit.
