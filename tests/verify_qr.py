#!/usr/bin/env python3
"""Decode every QR code in a label PDF and compare with the expected URL list.

usage: verify_qr.py labels.pdf expected.txt [--start N]
Needs: pdftoppm (poppler-utils), pillow, zxing-cpp.
Created with AI assistance for Journey018.
"""
import glob, os, subprocess, sys, tempfile
import zxingcpp
from PIL import Image

pdf, expected_path = sys.argv[1], sys.argv[2]
expected = [l.strip() for l in open(expected_path, encoding="utf-8") if l.strip()]
got = []
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(["pdftoppm", "-r", "300", "-png", pdf, os.path.join(tmp, "p")], check=True)
    pages = sorted(glob.glob(os.path.join(tmp, "p*.png")))
    for f in pages:
        items = []
        for r in zxingcpp.read_barcodes(Image.open(f)):
            p = r.position
            xs = [p.top_left.x, p.top_right.x, p.bottom_left.x, p.bottom_right.x]
            ys = [p.top_left.y, p.top_right.y, p.bottom_left.y, p.bottom_right.y]
            items.append(((min(ys) + max(ys)) / 2, (min(xs) + max(xs)) / 2, r.text))
        items.sort(key=lambda t: t[0])
        rows = []
        for it in items:
            if rows and abs(rows[-1][0][0] - it[0]) < 40:
                rows[-1].append(it)
            else:
                rows.append([it])
        for row in rows:
            got.extend(t[2] for t in sorted(row, key=lambda t: t[1]))
info = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout
size = next((l for l in info.splitlines() if l.startswith("Page size")), "")
print(f"{pdf}: {len(pages)} page(s); {size}")
print(f"decoded {len(got)} QR codes; expected {len(expected)}")
ok = got == expected
bad = [t for t in got if not t.startswith("https://journey081.github.io/plants/")]
print("order and URLs match:", ok, "| non-GitHub-Pages URLs:", len(bad))
if not ok:
    for i, (a, b) in enumerate(zip(got, expected)):
        if a != b:
            print("first difference at", i, a, b)
            break
sys.exit(0 if ok and not bad and "612 x 792" in size else 1)
