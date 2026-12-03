#!/usr/bin/env python3
"""Copy the best-rated art of mdview into the website.

The script reads the figures and the scores of the viewers (mdview/art/figures, or $VIEWKIT_ART/figures).
It takes only the organisms of Haeckel's "Kunstformen der Natur" (1904, public domain, ids oNNN-NN).
It does not take the other figures (ids pNNN-N), because their source is under copyright.

It copies each figure with a score of at least --min-score, and each figure of a plate in scripts/art-plates.txt
(score 0 if it has no vote), to static/art/ and writes data/art.json.
Each figure keeps its caption from the manifest (two lines: the name with the figure numbers, then the kind and a
short description). The page shows it in a tip when the pointer is on the figure.
It removes old figures from static/art/. Run it again when the scores change in mdview.

    python3 scripts/import_art.py [--min-score 1]
"""
import argparse
import json
import os
import re
import shutil
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
OUT_IMG = SITE / "static" / "art"
OUT_DATA = SITE / "data" / "art.json"
PLATES = SITE / "scripts" / "art-plates.txt"
ORGANISM = re.compile(r"o\d{3}-\d{2}")


def art_dir():
    if os.environ.get("VIEWKIT_ART"):
        return Path(os.environ["VIEWKIT_ART"]).expanduser() / "figures"
    for d in (Path.home() / "tools/viewers/viewkit/art", Path.home() / "tools/viewers/mdview/art"):
        if d.is_dir():
            return d / "figures"
    raise SystemExit("No art folder found. Set VIEWKIT_ART.")


def plates():
    if not PLATES.is_file():
        return set()
    text = "\n".join(l.split("#")[0] for l in PLATES.read_text().splitlines())
    return {int(x) for x in re.split(r"[\s,]+", text) if x}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--min-score", type=int, default=1)
    args = ap.parse_args()

    src = art_dir()
    manifest = {f["id"]: f for f in json.loads((src / "manifest.json").read_text())}
    raw = json.loads((src / "scores.json").read_text())
    scores = {k: v["up"] - v["down"] if isinstance(v, dict) else v for k, v in raw.items()}

    keep_plates = plates()
    picked = []
    for fid, f in sorted(manifest.items(), key=lambda x: (-scores.get(x[0], 0), x[0])):
        score = scores.get(fid, 0)
        name = f.get("name", "")  # for example tafel_003_stentor_o18
        m = re.match(r"tafel_(\d+)_([a-z]+)", name)
        plate = int(m.group(1)) if m else None
        if not ORGANISM.fullmatch(fid) or not f.get("line") or not (src / f["line"]).is_file():
            continue
        if score < args.min_score and plate not in keep_plates:
            continue
        picked.append({"id": fid, "file": f["line"], "w": f["w"], "h": f["h"], "score": score,
                       "plate": plate, "genus": m.group(2).capitalize() if m else "",
                       "caption": [str(t).strip() for t in f.get("caption") or [] if str(t).strip()]})

    OUT_IMG.mkdir(parents=True, exist_ok=True)
    keep = {p["file"] for p in picked}
    for old in OUT_IMG.glob("*.webp"):
        if old.name not in keep:
            old.unlink()
    for p in picked:
        shutil.copy2(src / p["file"], OUT_IMG / p["file"])
    OUT_DATA.write_text(json.dumps(picked, indent=1) + "\n")
    size = sum((OUT_IMG / p["file"]).stat().st_size for p in picked) // 1024
    print(f"{len(picked)} figures ({size} KB) in {OUT_IMG.relative_to(SITE)}, list in {OUT_DATA.relative_to(SITE)}")


if __name__ == "__main__":
    main()
