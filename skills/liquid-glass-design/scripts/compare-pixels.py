"""Compare browser PNG captures from two benchmark runs (requires Pillow)."""

import argparse
import json
from pathlib import Path

from PIL import Image, ImageChops


def compare(before, after):
    with Image.open(before) as first, Image.open(after) as second:
        if first.size != second.size:
            raise ValueError(f"{before.name}: different image dimensions")
        red, green, blue = ImageChops.difference(first.convert("RGB"), second.convert("RGB")).split()
        maximum = ImageChops.lighter(ImageChops.lighter(red, green), blue)
        counts = maximum.histogram()
        pixels = sum(counts)
        return {
            "image": before.name,
            "pixels": pixels,
            "changed": pixels - counts[0],
            "overTwoLevels": sum(counts[3:]),
            "maxChannelDelta": max(i for i, count in enumerate(counts) if count),
            "meanMaxChannelDelta": sum(i * count for i, count in enumerate(counts)) / pixels,
        }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    parser.add_argument("--max-changed-percent", type=float)
    args = parser.parse_args()
    inputs = sorted(args.before.glob("*.png"))
    if not inputs or {p.name for p in inputs} != {p.name for p in args.after.glob("*.png")}:
        parser.error("Both directories must contain the same non-empty PNG set")
    rows = [compare(path, args.after / path.name) for path in inputs]
    print(json.dumps(rows, indent=2))
    if args.max_changed_percent is not None and any(
        100 * row["overTwoLevels"] / row["pixels"] > args.max_changed_percent for row in rows
    ):
        raise SystemExit(1)


if __name__ == "__main__":
    main()

