from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
FONT_PATH = "/System/Library/Fonts/Hiragino Sans GB.ttc"
BLUE = "#245F9E"
ORANGE = "#EF6C00"


def font(size: int):
    return ImageFont.truetype(FONT_PATH, size=size)


def panel(draw, x, title, accent, mobile):
    dot_x = x + (16 if mobile else 20)
    dot_y = 28 if mobile else 34
    radius = 6 if mobile else 7
    draw.ellipse((dot_x - radius, dot_y - radius, dot_x + radius, dot_y + radius), fill=accent)
    draw.text((dot_x + 14, 12 if mobile else 17), title, fill="#202A30", font=font(20 if mobile else 25))
    draw.text(
        (dot_x + 14, 43 if mobile else 53),
        "同一页面 · 同一内容 · 仅覆盖色彩令牌",
        fill="#68747A",
        font=font(12 if mobile else 14),
    )


def build(kind, mobile=False):
    current = Image.open(ROOT / f"brand-current-{kind}.png").convert("RGB")
    candidate = Image.open(ROOT / f"brand-oohforce-{kind}.png").convert("RGB")
    if mobile:
        width, height = 390, 844
        margin, gap, header, bottom = 12, 12, 76, 12
    else:
        width, height = 1200, 833
        margin, gap, header, bottom = 16, 24, 88, 24
        current = current.resize((width, height), Image.Resampling.LANCZOS)
        candidate = candidate.resize((width, height), Image.Resampling.LANCZOS)

    sheet = Image.new("RGB", (margin * 2 + width * 2 + gap, header + height + bottom), "#F1F3F4")
    draw = ImageDraw.Draw(sheet)
    panel(draw, margin, "V1.2｜雾灰＋钢轨蓝", BLUE, mobile)
    panel(draw, margin + width + gap, "品牌融合版｜炭黑＋欧孚士橙", ORANGE, mobile)

    for x, image in ((margin, current), (margin + width + gap, candidate)):
        mask = Image.new("L", (width, height), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, width - 1, height - 1), radius=10, fill=255)
        sheet.paste(image, (x, header), mask)
        draw.rounded_rectangle((x, header, x + width - 1, header + height - 1), radius=10, outline="#D2D8DB", width=1)

    output = ROOT / f"oohforce-comparison-{kind}.png"
    sheet.save(output, optimize=True)
    print(f"{output.name}: {sheet.width}×{sheet.height}, {output.stat().st_size} bytes")


if __name__ == "__main__":
    build("desktop")
    build("dark")
    build("mobile", mobile=True)
