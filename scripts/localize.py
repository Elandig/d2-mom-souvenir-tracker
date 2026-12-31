"""Extract Valve's item, event and hero strings from a Dota 2 installation."""
import json
import re
import struct
import sys
from pathlib import Path

src = Path(__file__).resolve().parents[1] / "src"
game = Path(sys.argv[1]) / "game"
addon = game / "dota_addons/dark_carnival"
catalogue = json.loads((src / "catalogue.json").read_text())
languages = json.loads((src / "languages.json").read_text())


def strings(text):
    pairs = re.findall(r'^\s*"([^"]+)"\s+"((?:[^"\\]|\\.)*)"', text, re.M)
    return {k.lower(): v.replace(r'\"', '"').strip() for k, v in pairs if v.strip()}


def packed_strings():
    """Read the localization entries from the VPK v2 directory."""
    root = game / "dota"
    files = {}
    prefixes = ('npc_dota_hero_', 'dota_gamemode_', 'dota_darkcarnivalachievement_')
    with (root / "pak01_dir.vpk").open("rb") as f:
        def token():
            result = bytearray()
            while (b := f.read(1)) and b != b'\0':
                result.extend(b)
            return result.decode()

        magic, version = struct.unpack('<II', f.read(8))
        if magic != 0x55AA1234 or version != 2:
            raise ValueError('Expected a VPK v2 directory')
        f.seek(28)
        while ext := token():
            while path := token():
                while name := token():
                    _, size, arc, offset, length, _ = struct.unpack('<IHHIIH', f.read(18))
                    pre = f.read(size)
                    if path != 'resource/localization' or ext != 'txt':
                        continue
                    if not name.startswith(('dark_carnival_game_mode_', 'abilities_')):
                        continue
                    with (root / f'pak01_{arc:03d}.vpk').open('rb') as data:
                        data.seek(offset)
                        tokens = strings((pre + data.read(length)).decode('utf-8-sig'))
                        files[name] = {k: v for k, v in tokens.items() if k.startswith(prefixes)}
    return files


def relics(language):
    prefix = 'dota_tooltip_ability_item_dark_carnival_relic_'
    tokens = strings((addon / f'resource/addon_{language}.txt').read_text())
    return {k[len(prefix):]: v for k, v in tokens.items() if k.startswith(prefix)}


packed = packed_strings()
hero_keys = {v: k for k, v in packed['abilities_english'].items() if k.endswith(':n') and '__' not in k}
english = relics('english')
keys = {v.lower(): k for k, v in english.items() if k + '_description' in english}
raw = (addon / 'scripts/npc/npc_items_relics.txt').read_text()
parts = re.split(r'^\s*"item_dark_carnival_relic_(\w+)"\s*\{', re.sub(r'//.*', '', raw), flags=re.M)
values = {}
for key, block in zip(parts[1::2], parts[2::2]):
    pairs = re.findall(r'"(\w+)"\s*(?:\{\s*"value"\s*)?"([^"]*)"', block)
    values[key.lower()] = {a.lower(): b for a, b in pairs}


def render(text, key):
    def replace(match):
        field = match[1].lower()
        # Older Brazilian and Chinese strings use the previous field name.
        if key == 'lightning_hands' and field == 'int_damage_multiplier':
            field = 'int_damage_pct'
        return values[key][field]

    text = re.sub(r'%([a-zA-Z_]\w*)%', replace, text).replace('%%', '%')
    text = re.sub(r'<[^>]+>|\\n', ' ', text)
    return ' '.join(text.split())


out = src / 'game'
out.mkdir(exist_ok=True)
for lang in languages:
    key = lang['key']
    tokens = relics(key)
    mode = packed.get('dark_carnival_game_mode_' + key, {})
    heroes = packed.get('abilities_' + key, {})
    achievement = mode.get('dota_darkcarnivalachievement_win_with_all_souvenirs', '')
    data = {
        'mode': mode.get('dota_gamemode_15', 'Midway of Madness'),
        'achievement': achievement.split('<')[0].strip(),
        'heroes': {},
        'items': {},
    }
    for hero in catalogue['heroes']:
        name = hero['name']
        localized = re.sub(r'^#\|[^|]*\|#', '', heroes.get(hero_keys[name], name))
        if name != localized:
            data['heroes'][name] = localized
    for item in catalogue['items']:
        k = keys.get(item['name'].lower())
        if not k:
            raise KeyError(item['name'])
        row = {}
        for attr, token in [('name', k), ('description', k + '_description')]:
            if token not in tokens:
                continue
            text = render(tokens[token], k)
            if key == 'english':
                item[attr] = text
            elif text != item[attr]:
                row[attr] = text
        if row:
            data['items'][item['id']] = row
    path = out / (lang['slug'] + '.json')
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
(src / 'catalogue.json').write_text(json.dumps(catalogue, ensure_ascii=False, indent=2) + '\n')
