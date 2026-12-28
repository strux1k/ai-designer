#!/usr/bin/env python3
"""Палитра из фото товара: главные цвета в hex с долей площади.
   python3 palette.py <фото> [--n 6] [--cutout]
--cutout: фото с прозрачным фоном (после cutout.mjs) — прозрачные пиксели не считаются.
Вывод: строки «#RRGGBB  доля%  светлота  насыщенность». Цвет товара — самый насыщенный из крупных.
"""
import sys, colorsys
from PIL import Image

args = sys.argv[1:]
if not args:
    sys.exit(__doc__)
path = args[0]
n = int(args[args.index("--n") + 1]) if "--n" in args else 8
im = Image.open(path).convert("RGBA")
im.thumbnail((400, 400))
px = [p for p in im.getdata() if p[3] > 200] if "--cutout" in args else [p for p in im.getdata()]
if not px:
    sys.exit("нет непрозрачных пикселей")
flat = Image.new("RGB", (len(px), 1))
flat.putdata([p[:3] for p in px])
q = flat.quantize(colors=n, method=Image.Quantize.MEDIANCUT)
pal = q.getpalette()[: n * 3]
counts = sorted(q.getcolors(), reverse=True)
total = sum(c for c, _ in counts)
rows = []
for c, i in counts:
    r, g, b = pal[i * 3 : i * 3 + 3]
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    rows.append((c / total, f"#{r:02X}{g:02X}{b:02X}", l, s))
for share, hx, l, s in rows:
    print(f"{hx}  {share*100:5.1f}%  светлота {l:.2f}  насыщ. {s:.2f}")
big = [r for r in rows if r[0] > 0.05]
score = lambda r: (r[3] if 0.12 < r[2] < 0.88 else 0) * (1 - abs(r[2] - 0.5))
acc = max(big or rows, key=score)
# Мелкий яркий цвет (кружок на этикетке, крышка, логотип) часто и есть акцент бренда.
bins = {}
for p_ in px:
    r, g, b = p_[:3]
    h, l, s_ = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    if s_ > 0.5 and 0.3 < l < 0.75:
        k = int(h * 18)
        e = bins.setdefault(k, [0, 0, 0, 0]); e[0] += 1; e[1] += r; e[2] += g; e[3] += b
small = sorted(((c, f"#{R//c:02X}{G//c:02X}{B//c:02X}") for c, R, G, B in bins.values() if c / len(px) > 0.0008), reverse=True)
if small:
    print("Мелкие яркие цвета (кандидаты в акцент, часто это цвет бренда): " + ", ".join(f"{hx} {c/len(px)*100:.1f}%" for c, hx in small[:3]))
if score(acc) < 0.08:
    print("Яркого цвета у товара нет: палитра нейтральная (белый, серый, чёрный), акцент берём от бренда или от одной детали")
else:
    print(f"Цвет товара (акцент): {acc[1]}")
