"""Rebuild the catalogue and two sprites from a saved MHTML archive."""
from email import message_from_bytes
from io import BytesIO
import json
from pathlib import Path
import re
import sys

from bs4 import BeautifulSoup
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


def extract(path):
    archive = message_from_bytes(path.read_bytes())
    parts = {p["Content-Location"]: p.get_payload(decode=True) for p in archive.walk()
             if p.get_content_type() == "image/png"}
    html = next(p for p in archive.walk() if p.get_content_type() == "text/html")
    soup = BeautifulSoup(html.get_payload(decode=True), "html.parser")
    icons = Image.new("RGBA", (16*32, 12*32))
    portraits = Image.new("RGBA", (4*64, 8*36))
    heroes, items, shared, counts = [], [], {}, {}

    def paste(tag, atlas, n, size, columns):
        png = Image.open(BytesIO(parts[tag.img["src"]]))
        assert png.size == size
        atlas.paste(png, (n % columns * size[0], n // columns * size[1]))

    def item(link, name, effect):
        slug = re.sub("[^a-z0-9]+", "-", name.lower().replace("'", "")).strip("-")
        paste(link, icons, len(items), (32, 32), 16)
        items.append(dict(id=slug, name=name, description=effect.strip().removeprefix(": ")))
        return slug

    for section in soup.select(".subSectionDesc"):
        title = section.find_previous(class_="subSectionTitle").get_text(strip=True)
        if title.startswith("Shared Souvenirs"):
            for link in section.select("a:has(img)"):
                label = link.find_next_sibling("b")
                pools = label.find_next_sibling("i")
                slug = item(link, label.get_text(strip=True), pools.next_sibling)
                totals = dict(re.findall(r"(main|flex) (\d+)", pools.text))
                counts[slug] = [int(totals.get(p, 0)) for p in ("main", "flex")]
                shared[link.img["src"]] = slug
        if not title.startswith("Heroes:"):
            continue
        for tag in section.find_all(recursive=False):
            if "bb_h2" in tag.get("class", []):
                paste(tag, portraits, len(heroes), (64, 36), 4)
                hero = dict(name=tag.get_text(strip=True), exclusive=[], main=[], flex=[])
                heroes.append(hero)
                pool = "exclusive"
            elif tag.name == "b" and tag.text.startswith("Shared main ("):
                pool = "main"
            elif tag.name == "b" and tag.text.startswith("Flex ("):
                pool = "flex"
            elif tag.name == "a" and tag.img:
                if pool == "exclusive":
                    label = tag.find_next_sibling("b")
                    slug = item(tag, label.get_text(strip=True), label.next_sibling)
                else:
                    slug = shared[tag.img["src"]]
                hero[pool].append(slug)

    assert len(heroes) == 31 and len(shared) == 59
    assert len(items) == len({s['id'] for s in items}) == 184
    assert all(s["description"] and s["name"] for s in items)
    for hero in heroes:
        assert len(hero["exclusive"]) == (5 if hero["name"] == "Invoker" else 4)
        assert len(hero["main"]) + len(hero["exclusive"]) == 16
        assert 15 <= len(hero["flex"]) <= 19
        assert not set(hero["main"]) & set(hero["flex"])
    for slug, expected in counts.items():
        actual = [sum(slug in h[p] for h in heroes) for p in ("main", "flex")]
        assert actual == expected, (slug, actual, expected)
    icons.save(ROOT / "public/souvenirs.png", optimize=True)
    portraits.save(ROOT / "public/heroes.png", optimize=True)
    (ROOT / "src/catalogue.json").write_text(
        json.dumps(dict(items=items, heroes=heroes), indent=2, ensure_ascii=False) + "\n")
    print(f"Extracted {len(items)} souvenirs and {len(heroes)} heroes")


if __name__ == "__main__":
    extract(Path(sys.argv[1]))
