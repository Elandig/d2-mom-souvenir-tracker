# Midway of Madness souvenir tracker

[Open the tracker](https://elandig.github.io/d2-mom-souvenir-tracker/)

Track the **Collect every souvenir** achievement in Dota 2. A run counts after you beat the first boss.

Hover over the info icon beside the achievement progress. Drop or paste a screenshot of the full grid, or tap **Use camera** on a phone and photograph the monitor. Keep all 12 columns in view. Check the count and matches before saving. For tilted photos, **Calibrate grid** lets you mark four corners.

The tracker recognizes 184 bundled souvenirs. After a game update, check **Grid size** and rescan if the count is off. Save unfamiliar icons as **Local souvenirs**. You can name them, toggle their status and assign an exclusive hero or shared pools. Later scans match their artwork even when the icons move.

Heroes are ranked by the total number of missing exclusives and shared souvenirs in their main and flex pools. Ties favor more missing exclusives, then more shared items in the main pool.

The tracker starts in your browser’s language. The language selector saves your preference without changing your collection. Souvenir names match the game. Descriptions use Valve’s translations where available and tracker translations for the rest.

Images are processed on your device. This browser’s localStorage holds progress, custom mappings and small icon crops for local souvenirs. Full screenshots and photos are never stored by the tracker.

## Development

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Run `npm run check` for type checks or `npm run build` to build the static site in `dist/`.

`PLAYWRIGHT_CHANNEL=chrome npm test` builds and tests the site with installed Chrome. Without Chrome, run `npx playwright install chromium --only-shell` once, then `npm test`.

The catalogue and images are bundled. To refresh them, use Python with Beautiful Soup 4 and Pillow.

```sh
python3 scripts/extract.py /path/to/catalogue.mhtml
python3 scripts/order.py "/path/to/dota 2 beta"
python3 scripts/localize.py "/path/to/dota 2 beta"
```

Keep supplemental descriptions in `src/descriptions/` keyed by souvenir ID. Refreshing game data leaves them intact. Official descriptions always take priority.

## License

The tracker code is [MIT licensed](LICENSE.txt). Dota 2 and its associated marks are trademarks or registered trademarks of Valve Corporation. All Dota 2 game assets belong to Valve Corporation. This project is unofficial.
