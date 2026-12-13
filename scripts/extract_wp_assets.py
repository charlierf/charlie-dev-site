#!/usr/bin/env python3
"""Extract required media assets from adv_wordpress_public_html.zip into adv/assets/."""

import json
import os
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ZIP_PATH = ROOT / "adv_wordpress_public_html.zip"
ADV_ASSETS = ROOT / "adv" / "assets"
BLOG_ASSETS = ADV_ASSETS / "blog"

CORE_ASSETS = {
    "public_html/wp-content/uploads/2023/04/CharlieFonseca-logo-1.png": ADV_ASSETS / "logo-adv.png",
    "public_html/wp-content/uploads/2023/04/Foto.png": ADV_ASSETS / "charlie-adv.png",
    "public_html/wp-content/uploads/2023/04/Lawra-transparente-1.png": ADV_ASSETS / "lawra.png",
    "public_html/wp-content/uploads/2023/04/banner2.jpeg": ADV_ASSETS / "hero-bg.jpeg",
    "public_html/wp-content/uploads/2023/04/cropped-favicon-1.png": ADV_ASSETS / "favicon.png",
}

THUMB_RE = re.compile(r"-\d+x\d+(?:\.[^.]+)+$")
MEDIA_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"}


def main() -> None:
    if not ZIP_PATH.exists():
        raise FileNotFoundError(f"Backup zip not found: {ZIP_PATH}")

    ADV_ASSETS.mkdir(parents=True, exist_ok=True)
    BLOG_ASSETS.mkdir(parents=True, exist_ok=True)

    with zipfile.ZipFile(ZIP_PATH, "r") as zf:
        names = set(zf.namelist())

        # Extract core site assets
        for src, dst in CORE_ASSETS.items():
            if src not in names:
                raise KeyError(f"Expected core asset missing in zip: {src}")
            dst.parent.mkdir(parents=True, exist_ok=True)
            dst.write_bytes(zf.read(src))
            print(f"[core] {src} -> {dst.relative_to(ROOT)}")

        # Collect upload media (preferring .webp when available)
        candidates = []
        for name in sorted(names):
            if not name.startswith("public_html/wp-content/uploads/"):
                continue
            if name.endswith("/"):
                continue
            if ".bk." in name:
                continue
            if THUMB_RE.search(name):
                continue
            ext = Path(name).suffix.lower()
            if ext not in MEDIA_EXTS:
                continue
            candidates.append(name)

        manifest = {}
        for name in candidates:
            rel = name.removeprefix("public_html/wp-content/uploads/")
            # If this is a non-webp and a .webp twin exists (e.g. foo.png.webp), prefer .webp
            webp_twin = f"{name}.webp"
            if not name.endswith(".webp") and webp_twin in names:
                chosen = webp_twin
                chosen_rel = f"{rel}.webp"
            else:
                chosen = name
                chosen_rel = rel

            dst = BLOG_ASSETS / chosen_rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            if not dst.exists():
                dst.write_bytes(zf.read(chosen))

            # Map both original upload path and webp path to /assets/blog/<chosen_rel>
            web_path = f"/assets/blog/{chosen_rel}"
            manifest[f"/wp-content/uploads/{rel}"] = web_path
            if chosen_rel != rel:
                manifest[f"/wp-content/uploads/{chosen_rel}"] = web_path

        manifest_path = BLOG_ASSETS / "manifest.json"
        manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"[blog] Extracted {len(set(manifest.values()))} media files -> {manifest_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
