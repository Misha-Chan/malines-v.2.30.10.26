#!/usr/bin/env python3
"""Generate transparent Malines Atlas assets from the supplied dragon mark."""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "design" / "logo-source.jpg"
BUILD = ROOT / "build"
ASSETS = ROOT / "src" / "assets"

GOLD = (212, 175, 55)
INK = (5, 5, 5)
BADGE = (11, 11, 11)


def background_luminance(image: Image.Image) -> float:
    width, height = image.size
    samples = [
        image.getpixel((0, 0)),
        image.getpixel((width - 1, 0)),
        image.getpixel((0, height - 1)),
        image.getpixel((width - 1, height - 1)),
    ]
    values = [0.299 * r + 0.587 * g + 0.114 * b for r, g, b in samples]
    return sum(values) / len(values)


def make_mask(image: Image.Image) -> Image.Image:
    width, height = image.size
    background = background_luminance(image)
    mask = Image.new("L", (width, height), 0)
    pixels = mask.load()
    source = image.load()
    for y in range(height):
        for x in range(width):
            r, g, b = source[x, y]
            luminance = 0.299 * r + 0.587 * g + 0.114 * b
            alpha = (background - luminance - 8.0) / max(background - 20.0, 1.0)
            pixels[x, y] = max(0, min(255, int(alpha * 255)))
    return mask


def colored_mark(mask: Image.Image, color: tuple[int, int, int]) -> Image.Image:
    mark = Image.new("RGBA", mask.size, color + (0,))
    mark.putalpha(mask)
    return mark


def square_canvas(mark: Image.Image, size: int, padding: float = 0.08) -> Image.Image:
    bbox = mark.getbbox()
    if bbox is None:
        raise SystemExit("The source image has no dark mark.")
    cropped = mark.crop(bbox)
    available = int(size * (1 - padding * 2))
    scale = min(available / cropped.width, available / cropped.height)
    width = max(1, int(cropped.width * scale))
    height = max(1, int(cropped.height * scale))
    resized = cropped.resize((width, height), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.alpha_composite(resized, ((size - width) // 2, (size - height) // 2))
    return canvas


def circular_icon(mark: Image.Image, size: int = 512) -> Image.Image:
    icon = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(icon)
    inset = 6
    draw.ellipse((inset, inset, size - inset, size - inset), fill=BADGE + (255,))
    draw.ellipse(
        (inset + 2, inset + 2, size - inset - 2, size - inset - 2),
        outline=GOLD + (210,),
        width=3,
    )
    inner = square_canvas(mark, int(size * 0.72), padding=0.04)
    icon.alpha_composite(inner, ((size - inner.width) // 2, (size - inner.height) // 2))
    return icon


def main() -> None:
    if not SOURCE.exists():
        raise SystemExit(f"Missing source image: {SOURCE}")
    BUILD.mkdir(parents=True, exist_ok=True)
    ASSETS.mkdir(parents=True, exist_ok=True)

    image = Image.open(SOURCE).convert("RGB")
    mask = make_mask(image)
    mask.save(BUILD / "logo-mask.png")

    gold = square_canvas(colored_mark(mask, GOLD), 512)
    gold.save(ASSETS / "logo-gold.png")

    black = square_canvas(colored_mark(mask, INK), 512)
    black.save(BUILD / "logo-black.png")

    icon = circular_icon(gold)
    icon.save(BUILD / "icon.png")
    icon.resize((256, 256), Image.Resampling.LANCZOS).save(BUILD / "icon-256.png")

    print("wrote:")
    for path in [
        ASSETS / "logo-gold.png",
        BUILD / "logo-black.png",
        BUILD / "icon.png",
        BUILD / "icon-256.png",
    ]:
        with Image.open(path) as generated:
            print(f"  {path.relative_to(ROOT)} {generated.size} {generated.mode}")


if __name__ == "__main__":
    main()
