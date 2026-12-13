# Adapted

A biomimicry field guide: point your camera at something from nature, find the mechanism behind it,
keep it in your library, and share it anonymously to a community globe.

## Run it

- **Quickest:** open `index.html` in Chrome. Everything works except the live camera, which shows a demo viewfinder instead.
- **With the camera:** double-click `start.command` (or run `python3 -m http.server 8000` in this folder)
  and go to http://localhost:8000. Browsers only allow camera access on `localhost` or `https`.
- **On a phone:** host the folder anywhere with https (e.g. GitHub Pages or Netlify drop) and open it in Safari/Chrome.
  "Add to Home Screen" makes it full-screen.

On a laptop or desktop the app shows inside a phone frame. On phones and tablets it fills the screen in either orientation: small phones get 16px card names and a scrolling globe page, and tablets get more library columns with find pages and sheets kept to a readable width.

## Screens

| # | Screen | Notes |
|---|--------|-------|
| 01 | Splash | Logo animation, tap to skip |
| 02 | Globe, Community | Drag to spin, pinch/scroll to zoom; "Learn Something New" card row; tap a pin for its card, tap the map to close it, tap the pin again to open it; filters: what it does, what it is, design for, distance |
| 03 | Globe, Mine | Same globe and card row as Community, limited to the finds you took |
| 04/05 | Scan | Live camera, then a result card with what it found; the arrow adds it, the shutter rescans; flash, flip |
| 06 | Kept | Straight after a scan: photo, from / to, where it was found on the map; Delete or Keep |
| 07 | Find | Field record, mechanism, principle, design ideas (add your own), notes, found nearby, share to community, see on globe |
| 08 | Library | Mine or Community, search, sort, filters (what it does, what it is, design for, show, kept), bookmark any card |
| 09/10 | Share | "Already in the community" (duplicate species stays private) or "Shared anonymously" |

Deep links for reviewing a single screen: `index.html?screen=library`, `?screen=globe&mode=mine`,
`?screen=library&mode=mine`, `?screen=detail&id=f11`, `?screen=kept&id=f11`, `?screen=camera`.

## How it works

- `js/data.js`: functions (categories + colours), 36 species mechanisms, community pins, the 11 starting finds.
- `js/glyphs.js`: the tick icon, plus mechanism illustrations that are not shown at the moment (finds use photos).
- `photos/` + `js/photos.js`: one Wikimedia Commons photo per species, shown for the demo finds and community pins. Finds you scan use the photo you took instead. Photo and map credits (OpenStreetMap, OpenFreeMap) are in [CREDITS.md](CREDITS.md).
- `js/realmap.js`: the real map. MapLibre GL draws OpenStreetMap data (OpenFreeMap tiles) in the ADAPTED colours; it starts as a globe and zooms down to streets, parks and buildings. Needs an internet connection for the map tiles.
- `js/map.js`: d3 orthographic globe in the same colours as the real map, used as the fallback when WebGL is not available.
- `js/app.js`: screens, camera, sharing rules, saving.
- `css/styles.css`: the visual style, following the December 2026 Figma redesign: a white base with colour-filled cards and sections in the Adapted palette. Type uses four sizes only (40, 24, 16 and 14 px). Layout sits on a 4-column grid with 20 px margins and 12 px gutters, with spacing in steps of 4. These are set as variables at the top of the file.
- `fonts/`: ABC Areal (Regular, Medium, Bold), the only typeface used. These are Dinamo **trial** files: fine for a student project or presentation, but a public release needs a licence from abcdinamo.com.

Your finds, notes, ideas, bookmarks and shares are saved in the browser (localStorage).
To go back to the starting 11 finds, clear the site data for the page in the browser. (The profile screen, which had a reset button, is switched off for now; its code is still in `js/app.js` under "Profile".)

**Prototype note:** mechanism recognition is simulated. The camera picks a species you haven't found yet. The frame on screen when it locks on is frozen and saved as your photo.
Swapping in a real image classifier would happen in `Cam.lock()` in `js/app.js`.

Map data: © OpenStreetMap contributors (ODbL), tiles by OpenFreeMap / OpenMapTiles; fallback globe uses Natural Earth via world-atlas (public domain). Libraries: MapLibre GL JS (BSD-3), d3, topojson-client (ISC).
