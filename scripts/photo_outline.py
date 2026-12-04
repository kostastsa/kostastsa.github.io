#!/usr/bin/env python3
"""Make a line drawing (close to binary) of a photo, in the format of the Haeckel figures.

The output is an RGBA image: black, with the ink in the alpha channel. Thus it works as a CSS mask (.art) and
as a start mask for the Life engine (assets/js/life.js), like the figures in static/art/.

Steps: upscale 3x, bilateral filter (smooth the texture, keep the edges), XDoG (a difference of Gaussians
with a sharp threshold, which gives ink lines), remove the small specks, downscale to 2x with soft edges.

    uv run --with opencv-python-headless --with numpy scripts/photo_outline.py \
        static/images/profile.jpg static/images/profile-outline.webp [--sigma 1.8] [--min-area 25] [--preview p.png]

--crop X,Y,W,H takes a part of the photo first. --width N resizes the (cropped) photo to N pixels wide before the
steps above: the line width does not change with N, so a smaller N gives lines that stay thick at a small display
size. The output is 2N wide.
--mask keeps only the lines inside a foreground mask and draws its edge as the silhouette. To make a person mask on
the Mac: swift scripts/person_mask.swift photo.jpg mask.png. The avatar (static/images/avatar-outline.webp) came from

    --crop 230,10,820,820 --width 240 --sigma 1.6 --mask mask.png
"""
import argparse

import cv2
import numpy as np


def outline(img, sigma=1.8, k=1.6, p=20.0, phi=60.0, min_area=25, scale=3, mask=None, edge=7):
    """The ink (0..255) of img. With a mask (0/255, the size of img), keep only the lines inside the mask and
    draw its edge as a line `edge` pixels wide (at the 3x scale), but not along the border of the image."""
    img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_LANCZOS4)
    img = cv2.bilateralFilter(img, 9, 40, 9)
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    s = (1 + p) * cv2.GaussianBlur(g, (0, 0), sigma) - p * cv2.GaussianBlur(g, (0, 0), sigma * k)
    ink = (np.where(s >= 0, 0.0, -np.tanh(phi * s)) > 0.5).astype(np.uint8)
    if mask is not None:
        m = cv2.resize(mask, (ink.shape[1], ink.shape[0]), interpolation=cv2.INTER_LINEAR) > 127
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
        inner = cv2.erode(m, np.ones((edge, edge), np.uint8), borderType=cv2.BORDER_REPLICATE)
        ink = (ink & inner) | (m - inner)   # the lines inside, and the silhouette
    n, lab, st, _ = cv2.connectedComponentsWithStats(ink, connectivity=8)
    keep = np.zeros(n, bool)
    keep[1:] = st[1:, cv2.CC_STAT_AREA] >= min_area   # min_area is in pixels of the 3x image
    ink = keep[lab].astype(np.float32)
    h, w = ink.shape
    a = cv2.resize(ink, (w * 2 // scale, h * 2 // scale), interpolation=cv2.INTER_AREA)
    a = np.clip((a - 0.15) / 0.7, 0, 1)                 # soft edges one pixel wide, the rest 0 or 1
    return (255 * a).astype(np.uint8)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("out", help="an RGBA .webp (lossless) or .png")
    ap.add_argument("--sigma", type=float, default=1.8, help="the line scale: larger gives thicker, fewer lines")
    ap.add_argument("--min-area", type=int, default=25, help="remove ink specks smaller than this (3x pixels)")
    ap.add_argument("--preview", help="also write black on white to this file")
    ap.add_argument("--crop", help="X,Y,W,H: use only this part of the photo")
    ap.add_argument("--width", type=int, help="resize the photo to this width first")
    ap.add_argument("--mask", help="a foreground mask (white = keep): the size of the photo (then --crop applies to it too) or of the crop")
    ap.add_argument("--edge", type=int, default=7, help="the width of the silhouette line (3x pixels)")
    args = ap.parse_args()

    img = cv2.imread(args.src)
    if img is None:
        raise SystemExit(f"cannot read {args.src}")
    mask = cv2.imread(args.mask, cv2.IMREAD_GRAYSCALE) if args.mask else None
    if args.crop:
        x, y, w, h = map(int, args.crop.split(","))
        if mask is not None and mask.shape == img.shape[:2]:   # a mask of the full photo: crop it too
            mask = mask[y:y + h, x:x + w]
        img = img[y:y + h, x:x + w]
    if args.width:
        img = cv2.resize(img, (args.width, round(img.shape[0] * args.width / img.shape[1])), interpolation=cv2.INTER_AREA)
    if mask is not None:
        mask = cv2.resize(mask, (img.shape[1], img.shape[0]), interpolation=cv2.INTER_AREA)
    alpha = outline(img, sigma=args.sigma, min_area=args.min_area, mask=mask, edge=args.edge)
    rgba = np.dstack([np.zeros_like(alpha)] * 3 + [alpha])
    cv2.imwrite(args.out, rgba, [cv2.IMWRITE_WEBP_QUALITY, 101] if args.out.endswith(".webp") else [])  # 101 = lossless
    if args.preview:
        cv2.imwrite(args.preview, 255 - alpha)
    binary = ((alpha == 0) | (alpha == 255)).mean()
    print(f"{args.out}: {alpha.shape[1]}x{alpha.shape[0]}, {100 * binary:.1f}% of the pixels are 0 or 255")


if __name__ == "__main__":
    main()
