"""Optional. Read item order keys from a local Dota installation."""
import json
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[1] / "src"
addon = Path(sys.argv[1]) / "game/dota_addons/dark_carnival"
ids = dict(re.findall(r'"item_dark_carnival_relic_(.*?)"\s+"(\d+)"',
                      (addon / "scripts/npc/npc_ability_ids_custom.txt").read_text()))
names = {name.lower(): key for key, name in re.findall(
    r'"DOTA_Tooltip_Ability_item_dark_carnival_relic_(.*?)"\s+"([^"]+)"',
    (addon / "resource/addon_english.txt").read_text(), re.I) if key in ids}
items = json.loads((root / "catalogue.json").read_text())["items"]
keys = {i["id"]: names[i["name"].lower()] for i in items}
orders = {"numeric": sorted(keys, key=lambda x: int(ids[keys[x]])),
          "internal": sorted(keys, key=keys.get)}
(root / "orders.json").write_text(json.dumps(orders, indent=2) + "\n")
