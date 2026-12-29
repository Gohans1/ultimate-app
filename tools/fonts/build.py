"""Makes ui/icons/fonts and ui/icons/icon.blood.

    python tools/fonts/build.py SOURCES

SOURCES holds the files named in README.md beside this script. Needs fontTools and skia-pathops.
"""
import pathlib
import sys
from xml.etree import ElementTree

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

FEATURES = ["kern", "mark", "mkmk", "ccmp", "locl"]
# "calt" turns "->" into an arrow and "2x3" into "2×3", but a note has to look like what was typed. Slice Player wants it, and
# asks for it by this private name, which nothing turns on by itself.
CALT = "XCLT"


def rename_calt(font):
    table = font["GSUB"].table
    records = table.FeatureList.FeatureRecord
    for record in records:
        if record.FeatureTag == "calt":
            record.FeatureTag = CALT
    # The list has to be in the order of the names, and the languages count by it.
    order = sorted(range(len(records)), key=lambda i: records[i].FeatureTag)
    place = {old: new for new, old in enumerate(order)}
    table.FeatureList.FeatureRecord = [records[i] for i in order]
    for script in table.ScriptList.ScriptRecord:
        for system in [script.Script.DefaultLangSys] + [record.LangSys for record in script.Script.LangSysRecord]:
            if system:
                system.FeatureIndex = sorted(place[i] for i in system.FeatureIndex)


def letters(source, name, digits=False, player=False):
    font = TTFont(SOURCES / source, recalcTimestamp=False)
    if player:
        rename_calt(font)
    if digits:
        # The equal-width digits stand in for the ordinary ones, so that they need no feature.
        equal = next(f.Feature for f in font["GSUB"].table.FeatureList.FeatureRecord if f.FeatureTag == "tnum")
        swap = {}
        for index in equal.LookupListIndex:
            for table in font["GSUB"].table.LookupList.Lookup[index].SubTable:
                swap.update(getattr(table, "ExtSubTable", table).mapping)
        for table in font["cmap"].tables:
            if table.isUnicode():
                table.cmap = {code: swap.get(glyph, glyph) for code, glyph in table.cmap.items()}
    options = subset.Options(layout_features=FEATURES + ([CALT, "tnum"] if player else []), hinting=False, notdef_outline=True, name_IDs=[0, 1, 2, 3, 4, 5, 6, 13, 14, 16, 17])
    job = subset.Subsetter(options)
    # Everything but the private signs of the makers.
    job.populate(unicodes=[code for code in font.getBestCmap() if not 0xE000 <= code <= 0xF8FF])
    job.subset(font)
    if digits:
        assert len({font["hmtx"][font.getBestCmap()[code]][0] for code in range(0x30, 0x3A)}) == 1
    font.save(PACKAGE / "fonts" / name)


# An icon is drawn with lines as thick as the stems of the text beside it, whatever its size: 1.5, 2 or 2.5 px. So every
# icon is in the font once for each thickness, given here for the grid of 24.
LINES = [1.64, 1.8, 2.0, 2.25, 2.4, 2.57, 2.73, 3.0, 3.43, 3.75]
# The filled one of a chosen place, by the thickness of the lines cut out of it: at 22, 20 and 16 px. An icon without a
# closed shape has a line of 2.5 px there.
CHOSEN = {1.64: 2.73, 1.8: 3.0, 2.25: 3.75}
# Which elements of a drawing are filled, and which stay lines outside of them. The others are cut out.
FILLED = {
    "house": ([1], []), "bell": ([0], [1]), "notebook-text": ([4], [0, 1, 2, 3]), "sun-dim": ([0], [1, 2, 3, 4, 5, 6, 7, 8]),
    "server": ([0, 1], []), "lamp-desk": ([0, 1, 3], [2]), "pipette": ([2], [0, 1]), "pencil-line": ([1], [0]), "settings": ([0], []),
    "folder": ([0], []), "shield": ([0], []), "cpu": ([0], [2, 3, 4, 5, 6, 7, 8, 9]), "images": ([3], [0]), "box": ([0], []),
    "layout-grid": ([0, 1, 2, 3], []), "file-text": ([0], []), "bookmark": ([0], []), "pin": ([1], [0]), "notebook": ([4], [0, 1, 2, 3]),
    "monitor": ([0], [1, 2]), "flask-conical": ([0], [1]),
}
UNIT = 40
FIRST = 0xE000


def drawn(elements):
    path = pathops.Path()
    # y goes up in a font.
    pen = TransformPen(path.getPen(), (UNIT, 0, 0, -UNIT, 0, 24 * UNIT))
    for element in elements:
        SVGPath.fromstring(b'<svg xmlns="http://www.w3.org/2000/svg">' + ElementTree.tostring(element) + b"</svg>").draw(pen)
    return path


def stroked(elements, line):
    path = drawn(elements)
    path.stroke(line * UNIT, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4)
    path.convertConicsToQuads()
    path.simplify(fix_winding=True, keep_starting_points=False)
    return path


def filled(elements, shapes, outside, line):
    def pick(places):
        return [element for i, element in enumerate(elements) if i in places]

    body = pathops.op(drawn(pick(shapes)), stroked(pick(shapes), line), pathops.PathOp.UNION)
    holes = [i for i in range(len(elements)) if i not in shapes and i not in outside]
    if holes:
        body = pathops.op(body, stroked(pick(holes), line), pathops.PathOp.DIFFERENCE)
    if outside:
        body = pathops.op(body, stroked(pick(outside), line), pathops.PathOp.UNION)
    body.convertConicsToQuads()
    body.simplify(fix_winding=True, keep_starting_points=False)
    return body


def icons():
    names = (HERE / "icons.txt").read_text().split()
    glyphs, cmap = {".notdef": TTGlyphPen(None).glyph()}, {}
    for i, name in enumerate(names):
        elements = list(ElementTree.parse(SOURCES / "lucide" / f"{name}.svg").getroot())
        outlines = [stroked(elements, line) for line in LINES]
        for line, instead in CHOSEN.items():
            outlines.append(filled(elements, *FILLED[name], line) if name in FILLED else stroked(elements, instead))
        for j, outline in enumerate(outlines):
            pen = TTGlyphPen(None)
            outline.draw(Cu2QuPen(pen, 3.0, reverse_direction=False))
            glyphs[f"{name}.{j}"] = pen.glyph()
            cmap[FIRST + i * len(outlines) + j] = f"{name}.{j}"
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
    lines, chosen = (", ".join(str(line) for line in some) for some in (LINES, CHOSEN))
    (PACKAGE / "icon.blood").write_text(f"""/// Written by tools/fonts/build.py. To add an icon, add its name at the end of tools/fonts/icons.txt.
namespace icons

/// The names are Lucide's.
@derive(Copy, Eq, Show, std.EnumTag, std.Name, std.Variants)
pub enum Icon {{
{signs}}}

/// Every thickness in the font, for a grid of 24.
priv const LINES: [f64; {len(LINES)}] = [{lines}]

/// The filled signs come after them, by the thickness of what is cut out.
priv const CHOSEN: [f64; {len(CHOSEN)}] = [{chosen}]

priv const FIRST: u32 = 0x{FIRST:X}
""", encoding="utf-8", newline="\n")


(PACKAGE / "fonts").mkdir(parents=True, exist_ok=True)
letters("Inter-Regular.ttf", "text.ttf", player=True)
letters("Inter-Medium.ttf", "text-medium.ttf", player=True)
letters("Inter-SemiBold.ttf", "text-semibold.ttf", player=True)
letters("Inter-Bold.ttf", "text-bold.ttf", player=True)
letters("Inter-Italic.ttf", "text-italic.ttf")
letters("Inter-SemiBoldItalic.ttf", "text-semibold-italic.ttf")
letters("Inter-Regular.ttf", "numbers.ttf", digits=True)
letters("Inter-Medium.ttf", "numbers-medium.ttf", digits=True)
letters("Inter-SemiBold.ttf", "numbers-semibold.ttf", digits=True)
letters("JetBrainsMono-Regular.ttf", "code.ttf", player=True)
icons()
for file in sorted((PACKAGE / "fonts").iterdir()):
    print(f"{file.name:26} {file.stat().st_size // 1024:4} KB")
