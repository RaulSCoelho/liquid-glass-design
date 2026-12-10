"""Outline poster lines from Geist (SIL OFL) for prototype C. Same tool env as design/brand/kit/wordmark.py:
  uv run --no-project --python 3.12 --with fonttools --with brotli python design/prototypes/shared/outline.py <geist.woff2>
"""
import json
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

LINES = ["Bend light,", "not blur."]
font = instantiateVariableFont(TTFont(sys.argv[1]), {"wght": 640})
cmap, glyphs, hmtx = font.getBestCmap(), font.getGlyphSet(), font["hmtx"]
TRACKING = -30


def outline(text):
    pen = SVGPathPen(glyphs)
    x = 0
    for ch in text:
        name = cmap[ord(ch)]
        glyphs[name].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
        x += hmtx[name][0] + TRACKING
    return {"d": pen.getCommands(), "width": x}


out = {"lines": [outline(line) for line in LINES], "capHeight": font["OS/2"].sCapHeight}
Path(__file__).with_name("poster.json").write_text(json.dumps(out))
print("ok", [round(l["width"]) for l in out["lines"]])
