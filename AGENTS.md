# TravelHub UI rules

Use these rules for every TravelHub edit. The look comes from Brazilian road signs; the rules keep every screen the same.

## Look
- One stylesheet: `assets/app.css`. No inline styles, no second sheet, no new colour or text size without changing the rules here.
- Font Overpass. Text sizes: 28 (sign, totals, trip name), 20 (headings), 16 (everything), 13 (support). Inputs are always 16px.
- Green means something you can do or something done. Yellow means still ahead or still to do. Red means cancel, remove or an error.
- The green road sign appears only for upcoming trips: on the Home, and at the top of a planned trip. Never as decoration.
- White background, thin lines between rows. No cards, shadows, gradients or boxes inside boxes.
- Overpass sits high: buttons and fields have 3px of top padding to look centred.

## Shared pieces (use them, do not draw new ones)
- `listRow` / `.row`: every list. Name in bold, support text under it, value on the right, at least 60px high. The whole row opens the item; no edit button per row.
- `rankRow` / `.rank`: every ranking, with one horizontal bar. Counts always say their unit (`5 viagens`).
- `.road`: every route, in the trip and in the editor.
- `.segmented`: choosing one of a few views. `.tag`: short status in yellow. `.notice`: something missing, with its fix as a button.
- Buttons: filled (one per screen), outlined, text link, 44px icon.
- `Sheet` in `assets/pickers.js`: every choice from a list. `openPanel`: every list opened from the Home.

## Words
- Short labels in Portuguese, sentence case. No help paragraphs, no "?" helpers.
- Do not join facts with dots or arrows; use a comma. Do not repeat a status already shown in the same row.

## Screens
- Home: next trips, totals, days per year, latest trips, map, most visited places. Search and filters live only in Viagens. Years and places open Viagens already filtered; "Limpar filtros" undoes it.
- Only finished trips count in totals, years and rankings. Planned places appear in yellow.
- Map: one level at a time (Estados, Cidades, Países); the list beside it shows the same level. Tapping a place shows its trips.
- Save feedback uses the message at the bottom; errors in the editor stay above the save button.

## Trips and route
- Destinations are one visible route (`assets/route-editor.js`): order, days per city and dates that follow each other. The first city is the arrival and the last is the departure, so a trip can enter by one city and leave from another. Dates set by hand stay fixed.
- `Dias na cidade` is optional. Never count the whole trip as days of each city.
- People, tags and artists open the shared sheet with tick marks; do not bring back dropdowns under the field, the phone keyboard covers them. Prefer existing names; create only when none matches; mistaken suggestions can be removed there.
- One name per item: `TravelHubModel.list` splits `;`, `,` and line breaks. Never store several names in one entry.

## Places
- City search covers the whole world without choosing a country first, by the Portuguese name, and shows the country (or UF) under each city. Names and ranking live in `tools/city-names-pt.txt`; run `node tools/build-city-search.cjs` after changing it.
- Location pickers use the offline `assets/data/places` dataset: `index.json` first, then country files on demand. No online IBGE or geocoding calls.
- Brazil offline places come from the official IBGE municipality list; the auxiliary coordinate CSV only fills `lat/lng`.
- A missing city can be typed by hand; only set `lat/lng` when an offline record provides them.
- The small Home map comes from `node tools/build-brazil-map.cjs`.

## Phone
- One vertical scroll per screen, no sideways scroll, save button always visible in the editor, touch targets of 44px.
- One finger scrolls the page over the map; two fingers move and zoom the map.
