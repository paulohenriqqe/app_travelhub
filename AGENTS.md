# TravelHub rules

Use these rules for every TravelHub edit. They keep the repository small and every screen the same.

## Files
- `index.html` holds only the page, the two addresses of the sheet and `APP_VERSION`. Code lives in `assets/`, one file per subject; `assets/app.js` has what several screens share. Do not write code inside the page.
- No build and no copy: what is in `main` is the site. After changing a file of `assets/`, raise its `?v=` in `index.html` and `APP_VERSION`.
- Remove what stops being used in the same change: functions, styles, files and the merged branch. The history keeps the old versions.
- Never publish copies of the sheet, answers of the integration or files with personal data. Tests use invented data.
- Before publishing: `node --test tests/*.cjs`.

## Look
- One stylesheet: `assets/app.css`. No inline styles, no second sheet, no new colour or text size without changing the rules here.
- Titles and big numbers in DM Serif Display, everything else in DM Sans. Text is `--text` or `--small`: 16 and 13 on the computer, 15 and 12 on the phone (menu 11). Titles 30/22 (page), 22/19 (panel), 32/24 (trip name). Inputs are always 16px.
- White page. The picture comes first and its words sit under it with nothing around them; `.panel` (thin line, 20px corners) is only for numbers and forms. Shadows are only for what floats: labels, round buttons, the search capsule, the box of dates and the drawer (`--pin`, `--float`).
- Blue means where you have been and what you can open. Orange means where you are going, plus the one main button of the screen. Red means cancel, remove or an error.
- The chosen tab always carries the orange curve on its corner: top bar, phone bar, `.chips` and every `.segmented`.
- Every map has the sea: `--sea`, a lighter band along the coast (`--shore`, `--shore-near`), land in `--ground`, neighbours in `--around`. The same colours are in `MAP_COLORS`. What lies over a map is thin and lets it show through (`--glass`), never a solid white block. Names over a map are small labels (`.pin-name`), blue or orange under the pointer together with the place itself (`MapLook.light`), navy when it is the chosen one; `Cover.placeNames` finds where they fit and hides the ones that do not.
- Maps are only in the Home and in Mapa. In the Home the next moments have the map of their own cities (`data-cover`, `assets/cover.js`), light blue when lived and peach when ahead, always with the name of the UF or country on it. Everywhere else a moment is its icon and its name, large, without a map (`.moment-icon`, `.ticket`), until there are photos.
- The light map comes from `node tools/build-cover-map.cjs`. It simplifies each shared border once and lightly: a rougher line shows loops and gaps on the coast.

## Shared pieces (use them, do not draw new ones)
- `heading`: title of a panel, always with an icon. `tile`: the small square before a name, with an icon or a state/country code.
- `momentCard`: a moment as a card. `{ map: true }` is the picture of the Home (`.card`); without it, a low card with the icon on the left and the name, city and dates beside it (`.ticket`), used in Momentos.
- `listRow` / `.row`: every plain list, and the moments of one chosen place, where the same map would repeat. The whole row opens the item; no edit button per row. `tripIcon` picks the picture of a trip from its name, tags and artists.
- `rankRow` / `.rank`: every ranking, with one horizontal bar. Counts always say their unit (`5 momentos`).
- `.road`: every route, in the trip and in the editor.
- `.tag`: short status in orange. `.notice`: something missing, with its fix as a button.
- `Sheet` in `assets/pickers.js`: every choice from a list.
- Icons come from `assets/icons.js`. After using a new Lucide name, run `node tools/build-icons.cjs pasta-do-lucide/icons`.

## Words
- What the user records is a **momento** (masculine: planejado, concluído, novo), never viagem. The sheet and the code keep their old names (`Viagens`, `journey`, `trip`).
- A moment is always shown by its name; the city is support text.
- Short labels in Portuguese, sentence case. No help paragraphs, no "?" helpers.
- Do not join facts with dots or arrows; use a comma. Do not repeat a status already shown in the same row.

## Pages
- Every screen is a page with its own address (`assets/pages.js`): Início, Momentos, Mapa, Calendário, a trip and the editor. The logo and the title of any page lead to Início. The back button of the browser and of the phone must keep working.
- Home fits one screen, without scrolling, from 1280x600 up and on a common phone: the next three moments as pictures that take the height left (on the phone they slide sideways), then one box in the same thirds, with a thin grey line between the totals, the days per year and the map of Brazil. On the phone the map stays in Mapa. Recent moments live in Momentos and rankings in Mapa: do not bring copies of them to the Home, and make room before adding anything.
- The name of a country or UF on a picture stays on its own ground; only a place too small for it has the name on the sea, beside its own dot. In a moment with several, a name that does not fit is left out. Every country a moment passes through is painted.
- The cards of a row have the same lines: name, city, dates. The city is said even when the name of the moment has it.
- Say each thing once. A number, a place or a status that is already on the screen is not written again; a list or a ranking lives in one page only.
- Only finished trips count in totals and rankings. Planned days appear in orange beside the finished ones.
- Search and filters live only in Momentos.
- Map: one level at a time (UFs, Cidades, Países); say UF, never estado, and always "8 de 27 UFs", "1 de 195 países"; the list on its left shows the same level, and pointing at a line there colours the place and its label on the map. Every country and UF shows its name under the pointer, one label at a time, above the pins. The world has no end sideways; above and below there is only sea. In Cidades the land has no colour.
- Choosing a city in the list takes the map to it and dims the others.
- One orange button per screen: Novo momento, or Editar momento on the page of a moment (a round pencil on the corner of the phone).
- Page of a moment: large icon and name with the place, facts in a line, box with the dates and the action, then route, details, day plan and history split by thin lines.
- On the map, blue is where he has been, darker with more moments (a vertical scale over the map gives the numbers); orange is where he is going, plain on UFs and countries and a star of four points on cities. Pointing at a place lightens its own colour, never turns orange into blue.
- Totals on the Home come in three groups: Até hoje, No Brasil (UFs and Brazilian cities), No mundo (countries and all cities).
- Momentos: "Vem aí" first, the nearest on top, then what has been lived, year by year. What is ahead says when it comes; what is past says how many days it took, unless it was one.
- On the phone the map takes the whole screen and the list is a drawer over it (`assets/map-look.js`), moved by the page's own scroll: low, half (where it opens) and full, with a button to come back to the map. `MapLook.framing` says which part of the map is free, and every framing uses it.
- On the computer the map and the calendar never scroll; only the list beside them does.
- Calendário only shows moments and holidays (national, state and city of São Paulo, `assets/holidays.js`): days painted, holidays in red with their names side by side under the month. Touching a painted day shows its moment there; the moment opens from it. Weeks start on Sunday, here and in the date picker. On the phone, sliding sideways changes the year and keeps the month. Months stand 1, 2, 3, 4 or 6 in a row, never 5, so the last row is full; with 6 the whole year is in sight. No suggestions, no symbols without a name.
- Overseas territories are separate from their country in `assets/geo/world-countries.geojson`: a trip to France does not paint French Guiana.
- Save feedback uses the message at the bottom. What is missing in the editor is said on the field itself; a failed save stays above the save button. Errors stay until they are closed. Removing a city offers Desfazer.
- An empty screen always has the button for the next step.

## Trips and route
- Destinations are one visible route (`assets/route-editor.js`): order, days per city and dates that follow each other. The first city is the arrival and the last is the departure, so a trip can enter by one city and leave from another. Dates set by hand stay fixed.
- Every number says its unit. Days are only asked when there is more than one city; a single city takes the whole trip.
- A connection (`Só conexão`) is a city only passed through: a ring on the road and on the map, no days, counted in cities, UFs and countries but never in "Mais visitados" nor in the number of moments of a place. The sheet drops unknown fields of a stop, so it is stored as the stop's tag `Conexão` (`TravelHubModel.normalize` turns it into `connection`).
- `Dias na cidade` is optional. Never count the whole trip as days of each city.
- People, tags and artists open the shared sheet with tick marks; do not bring back dropdowns under the field, the phone keyboard covers them. Prefer existing names; create only when none matches; mistaken suggestions can be removed there.
- One name per item: `TravelHubModel.list` splits `;`, `,` and line breaks. Never store several names in one entry.

## Places
- City search covers the whole world without choosing a country first, by the Portuguese name, and shows the country (or UF) under each city. Names and ranking live in `tools/city-names-pt.txt`; run `node tools/build-city-search.cjs` after changing it.
- Location pickers use the offline `assets/data/places` dataset: `index.json` first, then country files on demand. No online IBGE or geocoding calls.
- Brazil offline places come from the official IBGE municipality list; the auxiliary coordinate CSV only fills `lat/lng`.
- A missing city can be typed by hand; only set `lat/lng` when an offline record provides them.

## Phone
- One vertical scroll per screen; only the pictures of the Home slide sideways, save button always visible in the editor, touch targets of 44px.
- One finger moves the map, two fingers zoom it; the drawer is what scrolls.
