"""Makes ui/icons/fonts and ui/icons/icon.blood.

    python tools/fonts/build.py SOURCES

SOURCES holds the files named in README.md beside this script. Needs fontTools and skia-pathops.
"""
import pathlib
import sys

import pathops
from fontTools import subset
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib import SVGPath
from fontTools.ttLib import TTFont

HERE = pathlib.Path(__file__).parent
PACKAGE = HERE.parent.parent / "ui" / "icons"
SOURCES = pathlib.Path(sys.argv[1])

# No "calt": it turns "->" into an arrow and "2x3" into "2×3", but a note has to look like what was typed.
FEATURES = ["kern", "mark", "mkmk", "ccmp", "locl"]


def letters(source, name, digits=False):
    font = TTFont(SOURCES / source, recalcTimestamp=False)
    if digits:
        # The equal-width digits stand in for the ordinary ones: pkg/ui can switch no font features on Windows.
        equal = next(f.Feature for f in font["GSUB"].table.FeatureList.FeatureRecord if f.FeatureTag == "tnum")
        swap = {}
        for index in equal.LookupListIndex:
            for table in font["GSUB"].table.LookupList.Lookup[index].SubTable:
                swap.update(getattr(table, "ExtSubTable", table).mapping)
        for table in font["cmap"].tables:
            if table.isUnicode():
                table.cmap = {code: swap.get(glyph, glyph) for code, glyph in table.cmap.items()}
    options = subset.Options(layout_features=FEATURES, hinting=False, notdef_outline=True, name_IDs=[0, 1, 2, 3, 4, 5, 6, 13, 14, 16, 17])
    job = subset.Subsetter(options)
    # Everything but the private signs of the makers.
    job.populate(unicodes=[code for code in font.getBestCmap() if not 0xE000 <= code <= 0xF8FF])
    job.subset(font)
    if digits:
        assert len({font["hmtx"][font.getBestCmap()[code]][0] for code in range(0x30, 0x3A)}) == 1
    font.save(PACKAGE / "fonts" / name)


# An icon is drawn with lines as thick as the stems of the text beside it, whatever its size: 1.5 px, or 2 px beside
# semibold. So every icon is in the font once for each thickness, given here for the grid of 24.
LINES = [1.64, 1.8, 2.0, 2.25, 2.57, 3.0]
UNIT = 40
FIRST = 0xE000


def icons():
    names = (HERE / "icons.txt").read_text().split()
    glyphs, cmap = {".notdef": TTGlyphPen(None).glyph()}, {}
    for i, name in enumerate(names):
        drawing = pathops.Path()
        # y goes up in a font.
        SVGPath(SOURCES / "lucide" / f"{name}.svg").draw(TransformPen(drawing.getPen(), (UNIT, 0, 0, -UNIT, 0, 24 * UNIT)))
        for j, line in enumerate(LINES):
            outline = pathops.Path(drawing)
            outline.stroke(line * UNIT, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4)
            outline.convertConicsToQuads()
            outline.simplify(fix_winding=True, keep_starting_points=False)
            pen = TTGlyphPen(None)
            outline.draw(Cu2QuPen(pen, 3.0, reverse_direction=False))
            glyphs[f"{name}.{j}"] = pen.glyph()
            cmap[FIRST + i * len(LINES) + j] = f"{name}.{j}"
    font = FontBuilder(24 * UNIT, isTTF=True)
    font.setupGlyphOrder(list(glyphs))
    font.setupCharacterMap(cmap)
    font.setupGlyf(glyphs)
    font.setupHorizontalMetrics({name: (24 * UNIT, getattr(glyph, "xMin", 0)) for name, glyph in glyphs.items()})
    # The line is as high as the grid, so an icon fills a square of its size.
    font.setupHorizontalHeader(ascent=24 * UNIT, descent=0)
    licence = (PACKAGE.parent.parent / "licenses" / "lucide.txt").read_text(encoding="utf-8")
    font.setupNameTable({"familyName": "Ultimate Icons", "styleName": "Regular", "copyright": "Lucide Contributors, Cole Bemis (Feather)", "licenseDescription": licence})
    font.setupOS2(fsType=0, sTypoAscender=24 * UNIT, sTypoDescender=0, sTypoLineGap=0, usWinAscent=24 * UNIT, usWinDescent=0)
    font.setupPost(keepGlyphNames=False)
    # The same drawings give the same file.
    font.font.recalcTimestamp = False
    font.updateHead(created=0, modified=0)
    font.save(PACKAGE / "fonts" / "icons.ttf")

    signs = "".join(f"    {''.join(part.capitalize() for part in name.split('-'))}\n" for name in names)
    lines = ", ".join(str(line) for line in LINES)
    (PACKAGE / "icon.blood").write_text(f"""/// Written by tools/fonts/build.py. To add an icon, add its name at the end of tools/fonts/icons.txt.
namespace icons

/// The names are Lucide's.
@derive(Copy, Eq, Show, std.EnumTag, std.Name, std.Variants)
pub enum Icon {{
{signs}}}

/// Every thickness in the font, for a grid of 24.
priv const LINES: [f64; {len(LINES)}] = [{lines}]

priv const FIRST: u32 = 0x{FIRST:X}
""", encoding="utf-8", newline="\n")


(PACKAGE / "fonts").mkdir(parents=True, exist_ok=True)
letters("Inter-Regular.ttf", "text.ttf")
letters("Inter-Medium.ttf", "text-medium.ttf")
letters("Inter-SemiBold.ttf", "text-semibold.ttf")
letters("Inter-Italic.ttf", "text-italic.ttf")
letters("Inter-SemiBoldItalic.ttf", "text-semibold-italic.ttf")
letters("Inter-Regular.ttf", "numbers.ttf", digits=True)
letters("Inter-Medium.ttf", "numbers-medium.ttf", digits=True)
letters("JetBrainsMono-Regular.ttf", "code.ttf")
icons()
for file in sorted((PACKAGE / "fonts").iterdir()):
    print(f"{file.name:26} {file.stat().st_size // 1024:4} KB")
