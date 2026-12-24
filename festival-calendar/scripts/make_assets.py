#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
FESTA CAL — Open Graph 대표 이미지(assets/og-cover.png, 1200x630) 생성 스크립트

  python3 scripts/make_assets.py

Pretendard 폰트(워크스페이스 ~/.local/share/fonts)로 제목·부제·배지를 합성합니다.
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "og-cover.png"
FONT_DIRS = [
    Path.home() / ".local" / "share" / "fonts",
    Path("/workspace/.local/share/fonts"),
    Path("/usr/share/fonts/pickle-hwp"),
]
W, H = 1200, 630


def font(name, size):
    for d in FONT_DIRS:
        p = d / name
        if p.exists():
            return ImageFont.truetype(str(p), size)
    for d in FONT_DIRS:
        for cand in d.glob("*.otf"):
            return ImageFont.truetype(str(cand), size)
        for cand in d.glob("*CJKkr*.ttf"):
            return ImageFont.truetype(str(cand), size)
    return ImageFont.load_default()


def main():
    img = Image.new("RGB", (W, H), "#120c20")
    # 배경 그라디언트 글로우
    glow = Image.new("RGB", (W, H), "#120c20")
    gd = ImageDraw.Draw(glow)
    for i in range(10, 0, -1):
        r = 420 + i * 30
        gd.ellipse((120 - r, -220 - r, 120 + r, -220 + r), fill=(int(255 * 0.16 * (1 - i / 12)), int(110 * 0.14 * (1 - i / 12)), int(80 * 0.12 * (1 - i / 12))))
        gd.ellipse((1120 - r, 140 - r, 1120 + r, 140 + r), fill=(int(120 * 0.16 * (1 - i / 12)), int(70 * 0.14 * (1 - i / 12)), int(160 * 0.14 * (1 - i / 12))))
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    img = Image.blend(img, glow, 0.65)
    d = ImageDraw.Draw(img)

    # 별·불빛 점
    import random
    random.seed(7)
    for _ in range(90):
        x = random.randint(0, W)
        y = random.randint(0, H)
        r = random.choice([1, 1, 1, 2, 2, 3])
        c = random.choice([(255, 180, 120), (255, 209, 102), (255, 111, 129), (140, 190, 255), (179, 154, 252)])
        a = random.randint(40, 130)
        d.ellipse((x - r, y - r, x + r, y + r), fill=tuple(int(v * a / 255 + bg * (1 - a / 255)) for v, bg in zip(c, (18, 12, 32))))

    # 상단 브랜드 배지 (티켓 아이콘)
    d.rounded_rectangle((70, 62, 132, 124), radius=16, fill="#ff9a5c")
    d.line((86, 88, 116, 88), fill="#2b0f00", width=5)
    for x in range(90, 116, 8):
        d.line((x, 80, x, 84), fill="#2b0f00", width=3)
        d.line((x, 92, x, 96), fill="#2b0f00", width=3)
    d.text((150, 66), "FESTA CAL", font=font("Pretendard-Black.otf", 34), fill="#ffb27f")
    d.text((150, 108), "전국 지역 축제 캘린더", font=font("Pretendard-SemiBold.otf", 22), fill="#a99bc6")

    # 제목
    d.text((70, 186), "전국 지역 축제", font=font("Pretendard-Black.otf", 92), fill="#ffffff")
    d.text((70, 292), "캘린더", font=font("Pretendard-Black.otf", 92), fill="#ff9a5c")
    d.text((70, 424), "2026.12 ~ 2027.05 · 전국 17개 시·도 · 247개 축제·전시·해맞이·빛축제",
           font=font("Pretendard-Bold.otf", 27), fill="#d8cdee")

    # 카테고리 배지
    badges = [("축제", "#ff7a45"), ("빛축제", "#5aa7f7"), ("해맞이", "#ffb84d"), ("전시", "#a78bfa"), ("무료체험", "#34d399")]
    x = 70
    y = 492
    bf = font("Pretendard-Bold.otf", 22)
    for label, color in badges:
        tw = d.textlength(label, font=bf)
        d.rounded_rectangle((x, y, x + tw + 34, y + 46), radius=23, fill=color)
        d.text((x + 17, y + 9), label, font=bf, fill="#1a1026")
        x += int(tw) + 48

    d.text((70, 570), "월별 · 시·도별 · 테마별 필터 | 리스트 · 카드 · 캘린더 뷰 | 공식 안내 바로가기",
           font=font("Pretendard-Regular.otf", 22), fill="#9a8fb5")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, "PNG", optimize=True)
    print("og-cover 생성 →", OUT, img.size)


if __name__ == "__main__":
    main()
