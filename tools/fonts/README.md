# Fonts

`build.py` makes everything in `ui/icons/fonts`, and `ui/icons/icon.blood`. It is needed only for another icon or a new version of a font.

Put these files in one folder, then run `python tools/fonts/build.py <folder>`:

- `Inter-Regular.ttf`, `-Medium`, `-SemiBold`, `-Bold`, `-Italic` and `-SemiBoldItalic` from `extras/ttf` of [Inter 4.1](https://github.com/rsms/inter/releases/tag/v4.1).
- `JetBrainsMono-Regular.ttf` from `fonts/ttf` of [JetBrains Mono 2.304](https://github.com/JetBrains/JetBrainsMono/releases/tag/v2.304).
- `lucide/`: the files in the folder `icons` of the npm package `lucide-static` 0.460.

SHA-256 of the fonts:

```text
288316099b1e0a47a4716d159098005eef7c0066921f34e3200393dbdb01947f  Inter-Bold.ttf
bbc051dd204b5019a1aa0bc0ae2aa8a05ab13e7a3f979fa357631dc7feb6833a  Inter-Italic.ttf
97ad806f526e41546d46365bb3a393145f75b7b1568913db74549ad8b8dba872  Inter-Medium.ttf
40d692fce188e4471e2b3cba937be967878f631ad3ebbbdcd587687c7ebe0c82  Inter-Regular.ttf
78a843fade9d4612a5567302fb595b56976eb5fcebf4fea5a5912d638bafcde3  Inter-SemiBold.ttf
eff2930c3d3b35d3fcf5f76252b6baef4c3e907d9d2fde1d16cf5d417f8deef4  Inter-SemiBoldItalic.ttf
a0bf60ef0f83c5ed4d7a75d45838548b1f6873372dfac88f71804491898d138f  JetBrainsMono-Regular.ttf
```

It needs Python with `fonttools` 4.67 and `skia-pathops` 0.9.

To add an icon, add its name at the end of `icons.txt`. No other sign gets another number then, so a phone page that still has the older font shows the right icons. The same sources give the same files, byte for byte.
