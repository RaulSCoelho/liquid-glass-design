"""Outline the "Liquid Glass Design" wordmark from Geist (SIL OFL 1.1) into SVG path data.

Run with the temporary tool env (nothing is added to the project):
  uv run --no-project --python 3.12 --with fonttools --with brotli python design/brand/kit/wordmark.py <geist.woff2>
Writes design/brand/kit/wordmark.json: {"d", "width", "capHeight", "xHeight", "ascender", "descender"} in font units (y down).
"""
import json
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

TEXT = "Liquid Glass Design"
WEIGHT = 560
TRACKING = -18  # font units per glyph gap (1000 upm): tight but not touching at display sizes

font = instantiateVariableFont(TTFont(sys.argv[1]), {"wght": WEIGHT})
cmap, glyphs, hmtx = font.getBestCmap(), font.getGlyphSet(), font["hmtx"]


# shortcut: advance widths + uniform tracking, no GPOS kerning; upgrade to HarfBuzz (uharfbuzz) if the text changes.
def outline(text):
    pen = SVGPathPen(glyphs)
    x = 0
    for i, ch in enumerate(text):
        name = cmap[ord(ch)]
        glyphs[name].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
        x += hmtx[name][0] + (TRACKING if i < len(text) - 1 else 0)
    return {"d": pen.getCommands(), "width": x}


full = outline(TEXT)
os2 = font["OS/2"]
out = {
    **full,
    "lines": [outline("Liquid Glass"), outline("Design")],
    "capHeight": os2.sCapHeight,
    "xHeight": os2.sxHeight,
    "ascender": font["hhea"].ascent,
    "descender": font["hhea"].descent,
    "weight": WEIGHT,
    "tracking": TRACKING,
}
Path(__file__).with_name("wordmark.json").write_text(json.dumps(out))
print("width", full["width"], "cap", os2.sCapHeight, "x", os2.sxHeight)
