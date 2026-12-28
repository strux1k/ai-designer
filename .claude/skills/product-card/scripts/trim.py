#!/usr/bin/env python3
"""Обрезка пустых прозрачных полей у вырезки и пропорции для рамки в Figma.
   python3 trim.py <вырезка.png> [<результат.png>] [--pad 8] [--erode 2]
Без второго пути перезаписывает файл. --erode N срезает N px по краю вырезки и смягчает край:
убирает тёмный или цветной ореол старого фона. N ≈ 0,25 % длинной стороны: после upscale ×4 обычно 6–10 px (например, 9 px при высоте 3600). Печатает размер, пропорцию и высоту рамки при ширинах 500/600/700.
"""
import sys
from PIL import Image

a = sys.argv[1:]
if not a:
    sys.exit(__doc__)
def flag(name, default):
    global a
    if name in a:
        i = a.index(name); v = int(a[i + 1]); a = a[:i] + a[i + 2:]; return v
    return default
pad = flag("--pad", 8)
erode = flag("--erode", 0)
src, dst = a[0], (a[1] if len(a) > 1 else a[0])
from PIL import ImageFilter
im = Image.open(src).convert("RGBA")
if erode:
    al = im.getchannel("A").filter(ImageFilter.MinFilter(erode * 2 + 1)).filter(ImageFilter.GaussianBlur(0.8))
    im.putalpha(al)
alpha = im.getchannel("A").point(lambda v: 255 if v > 12 else 0)
box = alpha.getbbox()
if not box:
    sys.exit("картинка пустая: нет непрозрачных пикселей")
l, t, r, b = box
l, t = max(0, l - pad), max(0, t - pad)
r, b = min(im.width, r + pad), min(im.height, b + pad)
out = im.crop((l, t, r, b))
out.save(dst)
w, h = out.size
print(f"{dst}: {w}×{h}, пропорция ш/в {w/h:.3f}")
for W in (500, 600, 700):
    print(f"  рамка {W} × {round(W*h/w)}")
for H in (900, 1000, 1100):
    print(f"  рамка {round(H*w/h)} × {H}")
if max(w, h) < 1400:
    print("Внимание: длинная сторона меньше 1400 px, для крупного товара сначала upscale.mjs")
