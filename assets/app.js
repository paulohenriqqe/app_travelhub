/* Shared pieces of every screen: names, dates, places, lists, the big map and the day plan. */
const ITINERARY_SLOTS = [
  { key: "manha", label: "Manhã" },
  { key: "tarde", label: "Tarde" },
  { key: "noite", label: "Noite" }
];

const UF_CENTROIDS = {
  AC: [-8.77, -70.55], AL: [-9.62, -36.82], AP: [1.41, -51.77], AM: [-3.47, -65.10], BA: [-12.96, -38.51], CE: [-5.20, -39.53], DF: [-15.78, -47.93], ES: [-19.19, -40.34],
  GO: [-16.64, -49.31], MA: [-5.42, -45.44], MT: [-12.64, -55.42], MS: [-20.51, -54.54], MG: [-18.10, -44.38], PA: [-3.79, -52.48], PB: [-7.28, -36.72], PR: [-24.89, -51.55],
  PE: [-8.38, -37.86], PI: [-6.60, -42.28], RJ: [-22.25, -42.66], RN: [-5.81, -36.59], RS: [-30.17, -53.50], RO: [-10.83, -63.34], RR: [1.99, -61.33], SC: [-27.45, -50.95],
  SP: [-22.19, -48.79], SE: [-10.57, -37.45], TO: [-10.25, -48.25]
};

const COUNTRY_CENTROIDS = {
  brasil: [-14.235, -51.9253],
  portugal: [39.3999, -8.2245],
  argentina: [-38.4161, -63.6167],
  bolivia: [-16.2902, -63.5887],
  chile: [-35.6751, -71.543],
  colombia: [4.5709, -74.2973],
  ecuador: [-1.8312, -78.1834],
  guiana: [4.8604, -58.9302],
  paraguai: [-23.4425, -58.4438],
  peru: [-9.19, -75.0152],
  suriname: [3.9193, -56.0278],
  uruguai: [-32.5228, -55.7658],
  venezuela: [6.4238, -66.5897],
  estadosunidos: [39.8283, -98.5795],
  usa: [39.8283, -98.5795],
  eua: [39.8283, -98.5795],
  mexico: [23.6345, -102.5528],
  espanha: [40.4637, -3.7492],
  franca: [46.2276, 2.2137],
  italia: [41.8719, 12.5674],
  reinounido: [55.3781, -3.436],
  inglaterra: [52.3555, -1.1743]
};

const COUNTRY_GEO_KEYS = {
  brasil: "brazil",
  portugal: "portugal",
  argentina: "argentina",
  chile: "chile",
  paraguai: "paraguay",
  uruguai: "uruguay",
  estadosunidos: "unitedstatesofamerica",
  usa: "unitedstatesofamerica",
  eua: "unitedstatesofamerica",
  mexico: "mexico",
  espanha: "spain",
  franca: "france",
  italia: "italy",
  reinounido: "unitedkingdom",
  inglaterra: "unitedkingdom"
};

const COUNTRY_LABELS_PT = {
  brazil: "Brasil",
  argentina: "Argentina",
  bolivia: "Bolívia",
  chile: "Chile",
  colombia: "Colômbia",
  ecuador: "Equador",
  guyana: "Guiana",
  paraguay: "Paraguai",
  peru: "Peru",
  suriname: "Suriname",
  uruguay: "Uruguai",
  venezuela: "Venezuela",
  mexico: "México",
  portugal: "Portugal",
  spain: "Espanha",
  france: "França",
  italy: "Itália",
  unitedkingdom: "Reino Unido",
  unitedstatesofamerica: "Estados Unidos"
};

const COUNTRY_LABEL_OVERRIDES_PT = {
  akrotirisovereignbasearea: "Akrotiri",
  ashmoreandcartierislands: "Ashmore e Cartier",
  bajonuevobankpetrelis: "Banco Bajo Nuevo",
  baykonurcosmodrome: "Baikonur",
  birtawil: "Bir Tawil",
  brazilianisland: "Ilha Brasileira",
  clippertonisland: "Ilha Clipperton",
  coralseaislands: "Ilhas do Mar de Coral",
  cyprusnomansarea: "Zona neutra do Chipre",
  dhekeliasovereignbasearea: "Dhekelia",
  france: "França",
  indianoceanterritories: "Territórios do Oceano Índico",
  kosovo: "Kosovo",
  northerncyprus: "Norte do Chipre",
  norway: "Noruega",
  scarboroughreef: "Recife Scarborough",
  serranillabank: "Banco Serranilla",
  siachenglacier: "Geleira Siachen",
  somaliland: "Somalilândia",
  southernpatagonianicefield: "Campo de gelo patagônico",
  spratlyislands: "Ilhas Spratly",
  taiwan: "Taiwan",
  usnavalbaseguantanamobay: "Guantánamo"
};

const countryDisplayNamesPt = typeof Intl !== "undefined" && Intl.DisplayNames
  ? new Intl.DisplayNames(["pt-BR"], { type: "region" })
  : null;

const LEGACY_TEXT_FIXES = {
  barbaramoreira: "Bárbara Moreira",
  barbramoreira: "Bárbara Moreira",
  brbaramoreira: "Bárbara Moreira",
  joaolucas: "João Lucas",
  joolucas: "João Lucas",
  saopaulo: "São Paulo",
  sopaulo: "São Paulo",
  spaulo: "São Paulo",
  historia: "História",
  histria: "História",
  joaopessoa: "João Pessoa",
  jopessoa: "João Pessoa",
  camposdojordao: "Campos do Jordão",
  camposdojordo: "Campos do Jordão",
  jaguariuna: "Jaguariúna",
  jaguarina: "Jaguariúna",
  jaguariunasp: "Jaguariúna - SP",
  jaguarinasp: "Jaguariúna - SP",
  maceio: "Maceió",
  macei: "Maceió",
  buzios: "Búzios",
  bzios: "Búzios",
  montesiao: "Monte Sião",
  montesio: "Monte Sião",
  pascoa: "Páscoa",
  pscoa: "Páscoa",
  ferias: "Férias",
  frias: "Férias",
  festatipica: "Festa típica",
  festatpica: "Festa típica",
  parquedediversoes: "Parque de Diversões",
  parquedediverses: "Parque de Diversões",
  gloriagroove: "Glória Groove",
  glriagroove: "Glória Groove",
  maiaraemaraisa: "Maiara e Maraísa",
  maiaraemarasa: "Maiara e Maraísa"
};

const DEFAULT_GLOBAL_COUNTRIES = [
  "Alemanha", "Argentina", "Austrália", "Áustria", "Bélgica", "Bolívia", "Brasil", "Canadá", "Chile", "China",
  "Colômbia", "Coreia do Sul", "Dinamarca", "Egito", "Emirados Árabes Unidos", "Espanha", "Estados Unidos", "França",
  "Grécia", "Holanda", "Hungria", "Índia", "Irlanda", "Itália", "Japão", "Marrocos", "México", "Noruega",
  "Nova Zelândia", "Paraguai", "Peru", "Portugal", "Reino Unido", "Suécia", "Suíça", "Turquia", "Uruguai"
];

const COUNTRY_CANONICAL_LABELS = Object.freeze({
  ...Object.fromEntries(DEFAULT_GLOBAL_COUNTRIES.map(country => [normalizeLookupKey(country), country])),
  br: "Brasil",
  brazil: "Brasil",
  usa: "Estados Unidos",
  eua: "Estados Unidos",
  unitedstates: "Estados Unidos",
  estadosunidos: "Estados Unidos",
  uk: "Reino Unido",
  unitedkingdom: "Reino Unido",
  reinounido: "Reino Unido",
  uae: "Emirados Árabes Unidos",
  emiradosarabesunidos: "Emirados Árabes Unidos",
  emiradosrabesunidos: "Emirados Árabes Unidos"
});

const state = {
  trips: [],
  plans: [],
  activeView: "dashboard",
  mapDetail: "states",
  selectedMapFeature: null,
  map: null,
  mapLayer: null,
  geoData: { world: null, brazil: null },
  loaded: { trips: false, plans: false },
  errors: { trips: "", plans: "", geo: "" },
  lists: { tags: [], artists: [], companions: [] },
  formPlanTags: [],
  formPlanArtists: [],
  formPlanCompanions: [],
  formPlanCities: [],
  currentPlanDraftItinerary: null,
  ibgeUFs: [],
  places: { countries: [], byKey: {}, byIso2: {}, countryData: {}, loading: {} }
};

let planCityBlockCounter = 0;
let toastTimer = null;
function repairMojibake(value) {
  const text = String(value || "").trim();
  if (!text || !/[ÃÂ][\u0080-\u00BF]/.test(text)) return text;
  try {
    const bytes = Uint8Array.from(text.split("").map(char => char.charCodeAt(0) & 255));
    const decoded = new TextDecoder("utf-8").decode(bytes).trim();
    return decoded || text;
  } catch (error) {
    return text;
  }
}

function normalizeLookupKey(value) {
  return repairMojibake(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/gi, "")
    .toLowerCase();
}

function resolveLegacyTextFix(value) {
  const raw = String(value || "").trim();
  const key = normalizeLookupKey(raw);
  if (!key) return "";
  if (LEGACY_TEXT_FIXES[key]) return LEGACY_TEXT_FIXES[key];
  if (!raw.includes(" ")) return "";
  const signature = key.replace(/[aeiou]/g, "");
  const candidates = [...new Set(
    Object.entries(LEGACY_TEXT_FIXES)
      .filter(([legacyKey]) => legacyKey.replace(/[aeiou]/g, "") === signature)
      .map(([, fixed]) => fixed)
  )];
  return candidates.length === 1 ? candidates[0] : "";
}

const LOWERCASE_WORDS = new Set(["a", "e", "o", "as", "os", "da", "de", "do", "das", "dos", "em", "na", "no", "del", "di", "du", "la", "y"]);

function titleCaseLabel(value) {
  const words = String(value || "").trim().split(/\s+/).filter(Boolean);
  return words.map((word, index) => {
    if (word.length <= 3 && /^[A-Z0-9]+$/.test(word)) return word;
    const lower = word.toLowerCase();
    if (index && LOWERCASE_WORDS.has(lower)) return lower;
    return lower.replace(/(^|[-'’(])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase());
  }).join(" ");
}

function cleanTextValue(value) {
  const compact = repairMojibake(value).replace(/\s+/g, " ").trim();
  if (!compact) return "";
  return resolveLegacyTextFix(compact) || compact;
}

function normalizeListValue(listKey, value) {
  let text = cleanTextValue(value);
  if (!text) return "";
  if (listKey === "tags") text = titleCaseLabel(text);
  return resolveLegacyTextFix(text) || text;
}

function dedupeValues(values, listKey) {
  const map = new Map();
  (values || []).forEach(value => {
    const cleaned = listKey ? normalizeListValue(listKey, value) : cleanTextValue(value);
    if (!cleaned) return;
    const key = normalizeLookupKey(cleaned);
    if (!map.has(key)) map.set(key, cleaned);
  });
  return [...map.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

function isBrazilCountry(country) {
  return normalizeLookupKey(country || "Brasil") === "brasil";
}

function normalizeCountryValue(value) {
  const text = cleanTextValue(value || "Brasil");
  const key = normalizeLookupKey(text || "Brasil");
  if (!key) return "Brasil";
  const placeCountry = getPlaceCountryByKey(key);
  if (placeCountry) return placeCountry.displayName || placeCountry.name || text;
  if (COUNTRY_CANONICAL_LABELS[key]) return COUNTRY_CANONICAL_LABELS[key];
  return titleCaseLabel(text);
}

function normalizeRegionValue(value, country) {
  const text = cleanTextValue(value);
  if (!text) return "";
  return isBrazilCountry(country) ? text.slice(0, 2).toUpperCase() : titleCaseLabel(text);
}

function pluralizePt(count, singular, plural) {
  return count === 1 ? singular : plural;
}

function formatCountLabel(count, singular, plural) {
  return `${count} ${pluralizePt(count, singular, plural)}`;
}

function getPlaceCountryByKey(key) {
  return state.places.byKey?.[key] || null;
}

function getPlaceCountry(country) {
  const key = normalizeLookupKey(country || "Brasil");
  return getPlaceCountryByKey(key) || getPlaceCountryByKey(normalizeLookupKey(normalizeCountryValue(country || "Brasil")));
}

function getPlaceCountryCode(country) {
  const placeCountry = getPlaceCountry(country);
  return placeCountry?.iso2 || (isBrazilCountry(country) ? "BR" : "");
}

async function loadCountryCities(country) {
  const iso2 = getPlaceCountryCode(country);
  if (!iso2) return null;
  if (state.places.countryData[iso2]) return state.places.countryData[iso2];
  if (!state.places.loading[iso2]) {
    state.places.loading[iso2] = fetch(withCacheBust(`assets/data/places/${iso2}.json`))
      .then(response => {
        if (!response.ok) throw new Error(`Falha ao carregar cidades de ${iso2}.`);
        return response.json();
      })
      .then(data => {
        state.places.countryData[iso2] = data;
        return data;
      })
      .finally(() => {
        delete state.places.loading[iso2];
      });
  }
  try {
    return await state.places.loading[iso2];
  } catch (error) {
    return null;
  }
}

function formatLocationLabel(entity) {
  const country = normalizeCountryValue(entity.country || "Brasil");
  const region = cleanTextValue(entity.region || entity.uf || "");
  // "Madrid, Madrid, Espanha" says the same thing twice.
  const sameName = !isBrazilCountry(country) && normalizeLookupKey(region) === normalizeLookupKey(entity.city);
  const bits = [cleanTextValue(entity.city), sameName ? "" : region].filter(Boolean);
  if (!isBrazilCountry(country)) bits.push(country);
  return bits.join(", ");
}

function getTripLocationLabel(trip) {
  return formatLocationLabel(trip) || cleanTextValue(trip.city) || cleanTextValue(trip.country);
}

function cleanAndDedupeLists() {
  Object.keys(state.lists).forEach(key => {
    state.lists[key] = dedupeValues(TravelHubModel.list(state.lists[key]), key);
  });
}

function initializeTravelHub() {
  loadListsFromStorage();
  bindEvents();
  Journeys.install();
  loadPlacesIndex();
  Journeys.load();
  Pages.start();
}

function showToast(message, tone = "info", title, action) {
  const toast = document.getElementById("app-toast");
  if (!toast) return;
  const meta = {
    success: { icon: "circle-check", title: title || "Salvo" },
    error: { icon: "info", title: title || "Atenção" },
    info: { icon: "info", title: title || "Atualização" }
  }[tone] || { icon: "info", title: title || "Atualização" };

  toast.className = `app-toast ${tone}`;
  toast.innerHTML = `
    <i data-lucide="${meta.icon}"></i>
    <div>
      <strong>${escapeHtml(meta.title)}</strong>
      <span>${escapeHtml(message)}</span>
    </div>
    ${action ? `<button type="button" class="toast-action">${escapeHtml(action.label)}</button>` : tone === "error" ? '<button type="button" class="toast-action" aria-label="Fechar aviso"><i data-lucide="x"></i></button>' : ""}
  `;
  toast.querySelector(".toast-action")?.addEventListener("click", () => { toast.classList.remove("show"); action?.run(); });
  refreshIcons();
  if (toastTimer) window.clearTimeout(toastTimer);
  requestAnimationFrame(() => toast.classList.add("show"));
  // An error stays until it is read.
  if (tone !== "error") toastTimer = window.setTimeout(() => toast.classList.remove("show"), action ? 8000 : 4000);
}

function bindEvents() {
  document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => switchView(button.dataset.view)));
  document.querySelectorAll("[data-mode]").forEach(button => button.addEventListener("click", () => {
    setMapLevel(button.dataset.mode);
    renderMapLayer();
  }));
  const modal = document.getElementById("trip-modal");
  modal.addEventListener("click", event => { if (event.target === modal) closeModal(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && modal.classList.contains("open")) closeModal(); });
}

/* One level at a time: the buttons, the map and the list beside it always agree. */
function setMapLevel(level) {
  state.mapDetail = level;
  state.mapBrazil = false;
  state.selectedMapFeature = null;
  document.querySelectorAll("[data-mode]").forEach(item => {
    const active = item.dataset.mode === level;
    item.classList.toggle("active", active);
    item.setAttribute("aria-pressed", String(active));
  });
}

function loadListsFromStorage() {
  try {
    const saved = localStorage.getItem("travelhub_lists");
    if (saved) state.lists = { ...state.lists, ...JSON.parse(saved) };
    cleanAndDedupeLists();
  } catch (error) {}
}

function saveListsToStorage() {
  try {
    cleanAndDedupeLists();
    localStorage.setItem("travelhub_lists", JSON.stringify(state.lists));
  } catch (error) {}
}

function addToList(listKey, value) {
  const normalized = normalizeListValue(listKey, value);
  const lookup = normalizeLookupKey(normalized);
  if (!normalized || state.lists[listKey].some(item => normalizeLookupKey(item) === lookup)) return false;
  state.lists[listKey].push(normalized);
  state.lists[listKey] = dedupeValues(state.lists[listKey], listKey);
  saveListsToStorage();
  return true;
}

function removeFromList(listKey, value) {
  const lookup = normalizeLookupKey(value);
  state.lists[listKey] = state.lists[listKey].filter(item => normalizeLookupKey(item) !== lookup);
  saveListsToStorage();
}

function populateListsFromTrips(trips) {
  trips.forEach(trip => {
    trip.tags.forEach(tag => addToList("tags", tag));
    trip.artists.forEach(artist => addToList("artists", artist));
    trip.travelers.forEach(traveler => addToList("companions", traveler));
  });
}

let mapGeoRequest;
function ensureMapGeoData() {
  if (!state.geoData.world) mapGeoRequest ??= loadMapGeoData().finally(() => { mapGeoRequest = null; });
}

async function loadMapGeoData() {
  try {
    const [worldResponse, brazilResponse] = await Promise.all([
      fetch(withCacheBust("assets/geo/world-countries.geojson")),
      fetch(withCacheBust("assets/geo/brazil-states.geojson"))
    ]);

    if (!worldResponse.ok || !brazilResponse.ok) throw new Error("Falha ao carregar os arquivos geográficos.");

    const [world, brazil] = await Promise.all([worldResponse.json(), brazilResponse.json()]);
    state.geoData = { world, brazil };
    world.features.forEach(feature => { geoKeyByIso[feature.properties?.iso2] ??= getWorldFeatureKey(feature); });
    state.errors.geo = "";
    if (state.map) renderMapLayer();
  } catch (error) {
    state.geoData = { world: null, brazil: null };
    state.errors.geo = "A cobertura carregou sem as camadas territoriais locais.";
    if (state.map) renderMapLayer();
  }
}

async function loadPlacesIndex() {
  try {
    const response = await fetch(withCacheBust("assets/data/places/index.json"));
    if (!response.ok) throw new Error("Falha ao carregar base offline de lugares.");
    const data = await response.json();
    state.places.countries = (data.countries || []).map(country => ({
      ...country,
      displayName: normalizeCountryValue(country.displayName || country.name || country.iso2),
      states: (country.states || []).map(state => ({
        ...state,
        code: cleanTextValue(state.code),
        name: cleanTextValue(state.name)
      }))
    }));
    state.places.byKey = {};
    state.places.byIso2 = {};
    state.places.countries.forEach(country => {
      const aliases = [country.iso2, country.iso3, country.name, country.displayName].filter(Boolean);
      aliases.forEach(alias => {
        state.places.byKey[normalizeLookupKey(alias)] = country;
      });
      state.places.byIso2[country.iso2] = country;
    });
    const brazil = state.places.byIso2.BR;
    state.ibgeUFs = (brazil?.states || []).map(state => ({ sigla: state.code, nome: state.name }));
    RouteEditor.render();
  } catch (error) {}
}

function withCacheBust(url) {
  const separator = String(url).includes("?") ? "&" : "?";
  return `${url}${separator}v=${APP_VERSION}`;
}

function parseItinerary(rawValue, startDate, endDate) {
  const days = getDaysBetween(startDate, endDate);
  const empty = { days, slots: {}, notes: "" };
  if (!rawValue) return empty;

  try {
    const parsed = typeof rawValue === "string" ? JSON.parse(rawValue) : rawValue;
    if (parsed && typeof parsed === "object") {
      const normalizedDays = Array.isArray(parsed.days) && parsed.days.length ? parsed.days : days;
      const slots = {};
      normalizedDays.forEach(day => {
        const current = parsed.slots?.[day] || {};
        slots[day] = {
          manha: current.manha || current.Manha || "",
          tarde: current.tarde || current.Tarde || "",
          noite: current.noite || current.Noite || ""
        };
      });
      return { days: normalizedDays, slots, notes: parsed.notes || "" };
    }
  } catch (error) {}

  return { ...empty, notes: String(rawValue).trim() };
}

function safeParseFloat(value) {
  const parsed = parseFloat(String(value || "").replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

function getJourneyKey(trip) {
  return trip.journeyId || trip.id;
}

function getJourneyCount(trips) {
  return new Set((trips || []).map(getJourneyKey)).size;
}

function getJourneyGroups(trips) {
  const groups = new Map();
  trips.forEach(trip => {
    const id = getJourneyKey(trip);
    if (!groups.has(id)) groups.set(id, { ...trip, id, key: id, journeyId: id, name: Journeys.find(id)?.name || trip.name, trips: [], cities: [] });
    const group = groups.get(id);
    group.trips.push(trip);
    if (!group.cities.includes(trip.city)) group.cities.push(trip.city);
    group.count = group.trips.length;
  });
  groups.forEach((group, id) => {
    const order = Journeys.find(id)?.locations.map(stop => stop.city) || [], place = city => order.indexOf(city);
    group.trips.sort((a, b) => place(a.city) - place(b.city));
    group.cities.sort((a, b) => place(a) - place(b));
  });
  return [...groups.values()].sort((a, b) => b.startDate.localeCompare(a.startDate));
}

const geoKeyByIso = {};

function getGeoCountryKey(country) {
  const key = normalizeLookupKey(country || "Brasil");
  return COUNTRY_GEO_KEYS[key] || geoKeyByIso[getPlaceCountryCode(country) || countryIso(country)] || key;
}

function getWorldFeatureKey(feature) {
  const props = feature?.properties || {};
  const key = normalizeLookupKey(props.name || props.iso3 || props.iso2);
  return COUNTRY_GEO_KEYS[key] || key;
}

function getBrazilFeatureKey(feature) {
  const props = feature?.properties || {};
  return normalizeLookupKey(props.sigla || props.name);
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function hexToRgb(hex) {
  const clean = String(hex || "").replace("#", "");
  const full = clean.length === 3 ? clean.split("").map(char => char + char).join("") : clean;
  const int = parseInt(full, 16);
  return {
    r: (int >> 16) & 255,
    g: (int >> 8) & 255,
    b: int & 255
  };
}

function mixHexColors(fromHex, toHex, ratio) {
  const from = hexToRgb(fromHex);
  const to = hexToRgb(toHex);
  const weight = clamp(ratio, 0, 1);
  const r = Math.round(from.r + (to.r - from.r) * weight);
  const g = Math.round(from.g + (to.g - from.g) * weight);
  const b = Math.round(from.b + (to.b - from.b) * weight);
  return `rgb(${r}, ${g}, ${b})`;
}

/* Blue is where you have been, orange is where you are going. */
const MAP_COLORS = { land: "#f7f5ef", around: "#edebe3", border: "#d5d2c7", shore: "#d8f0f7", shoreNear: "#e6f7fb", few: "#8dbfde", many: "#0a4a78", planned: "#f37321", selected: "#0a2f4c", hover: "#5b9cc6", hoverPlanned: "#f9b384", touch: "#e6e3d8" };
/* What was not chosen steps back into the ground. */
const quietColor = color => { const from = color.startsWith("#") ? hexToRgb(color) : (([r, g, b]) => ({ r, g, b }))(color.match(/\d+/g).map(Number)), to = hexToRgb(MAP_COLORS.land); return `rgb(${["r", "g", "b"].map(part => Math.round(from[part] * .35 + to[part] * .65)).join(", ")})`; };
function getIntensityColor(value, max, palette = "country") {
  const safeMax = Math.max(max || 1, 1);
  const ratio = clamp(value / safeMax, 0, 1);
  return mixHexColors(MAP_COLORS.few, MAP_COLORS.many, Math.pow(ratio, 0.6));
}

function getCountryLabelPt(key, fallback = "", iso2 = "") {
  const fallbackText = cleanTextValue(fallback || key);
  const fallbackKey = normalizeLookupKey(fallbackText);
  const normalizedKey = normalizeLookupKey(key);
  const mapped = COUNTRY_LABELS_PT[normalizedKey] || COUNTRY_LABEL_OVERRIDES_PT[normalizedKey] || COUNTRY_LABEL_OVERRIDES_PT[fallbackKey];
  if (mapped) return mapped;
  const code = String(iso2 || "").trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(code) && countryDisplayNamesPt) {
    try {
      const displayName = countryDisplayNamesPt.of(code);
      if (displayName && displayName !== code) return displayName;
    } catch (error) {}
  }
  return normalizeCountryValue(fallbackText || key);
}

function getGeoFeatureCountryLabelPt(feature, key) {
  const props = feature?.properties || {};
  return getCountryLabelPt(key, props.name || key, props.iso2 || "");
}

function isMapFeatureSelected(kind, key) {
  return state.selectedMapFeature?.kind === kind && state.selectedMapFeature?.key === key;
}

function hasMapSelection(kind) {
  return state.selectedMapFeature?.kind === kind;
}

function setSelectedMapFeature(kind, key) {
  state.selectedMapFeature = { kind, key };
}

function focusMapSelection(kind, key) {
  setSelectedMapFeature(kind, key);
  // A city is a small dot: the map goes to it.
  renderMapLayer(kind !== "city");
  MapLook.chosen();
}

function clearMapSelection() {
  if (!state.selectedMapFeature) return;
  const { kind } = state.selectedMapFeature;
  state.selectedMapFeature = null;
  renderMapLayer(kind !== "city");
}

function buildMapCollections() {
  const countries = new Map();
  const regions = new Map();
  const cities = new Map();

  state.trips.slice().reverse().forEach(trip => {
    const countryKey = getGeoCountryKey(trip.country);
    if (!countries.has(countryKey)) countries.set(countryKey, { label: trip.country, trips: [] });
    countries.get(countryKey).trips.push(trip);

    if (isBrazilCountry(trip.country) && (trip.region || trip.uf)) {
      const regionKey = normalizeLookupKey(trip.region || trip.uf);
      if (!regions.has(regionKey)) regions.set(regionKey, { label: trip.region || trip.uf, trips: [] });
      regions.get(regionKey).trips.push(trip);
    }

    if (trip.city) {
      const cityKey = `${getGeoCountryKey(trip.country)}|${normalizeLookupKey(trip.region || trip.uf)}|${normalizeLookupKey(trip.city)}`;
      if (!cities.has(cityKey)) {
        cities.set(cityKey, {
          label: formatLocationLabel(trip) || trip.city,
          city: trip.city,
          region: trip.region || trip.uf,
          country: trip.country,
          trips: []
        });
      }
      cities.get(cityKey).trips.push(trip);
    }
  });

  // Passing through counts as having been there, but never adds to the moments of a place.
  [countries, regions, cities].forEach(map => map.forEach(item => {
    const groups = getJourneyGroups(item.trips), stayed = groups.filter(group => group.trips.some(row => !row.connection));
    item.connection = !stayed.length;
    item.trips = stayed.length ? stayed : groups;
  }));
  return { countries, regions, cities };
}

function buildPlannedCoverageCollections() {
  const countries = new Map();
  const regions = new Map();
  const cities = new Map();
  const plans = state.plans.filter(plan => plan.status === "planejado" && !!getMapCoordinates(plan));
  const addPlan = (map, key, item, plan) => {
    if (!map.has(key)) map.set(key, { ...item, plans: [] });
    if (!map.get(key).plans.includes(plan)) map.get(key).plans.push(plan);
  };

  plans.forEach(plan => (plan.locations?.length ? plan.locations : [plan]).forEach(stop => {
    const country = normalizeCountryValue(stop.country || "Brasil");
    const countryKey = getGeoCountryKey(country), region = stop.region || stop.uf;
    addPlan(countries, countryKey, { label: country }, plan);
    if (isBrazilCountry(country) && region) addPlan(regions, normalizeLookupKey(region), { label: region }, plan);
    if (stop.city) addPlan(cities, `${countryKey}|${normalizeLookupKey(region)}|${normalizeLookupKey(stop.city)}`, {
      label: formatLocationLabel(stop) || stop.city, city: stop.city, region, country, lat: stop.lat, lng: stop.lng
    }, plan);
  }));

  return { countries, regions, cities, plans };
}

function getUpcomingPlans(limit) {
  const today = Journeys.today();
  return state.plans
    .filter(plan => plan.status === "planejado")
    .filter(plan => {
      const referenceDate = plan.endDate || plan.startDate || "";
      return !referenceDate || referenceDate >= today;
    })
    .sort((a, b) => {
      const aDate = a.startDate || a.endDate || "9999-12-31";
      const bDate = b.startDate || b.endDate || "9999-12-31";
      if (aDate !== bDate) return aDate.localeCompare(bDate);
      return (a.destination || "").localeCompare(b.destination || "", "pt");
    })
    .slice(0, limit || 5);
}

function getMapCoordinates(entity) {
  if (Number.isFinite(entity?.lat) && Number.isFinite(entity?.lng)) {
    return { lat: entity.lat, lng: entity.lng };
  }

  const region = normalizeRegionValue(entity?.region || entity?.uf, entity?.country || "Brasil");
  const countryKey = normalizeLookupKey(entity?.country || "Brasil");
  const centroid = isBrazilCountry(entity?.country || "Brasil")
    ? UF_CENTROIDS[region]
    : COUNTRY_CENTROIDS[countryKey];
  if (!centroid) return null;

  const seed = String(entity?.city || entity?.destination || entity?.name || region || entity?.country || "travelhub");
  let hash = 0;
  for (let index = 0; index < seed.length; index++) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(index);
    hash |= 0;
  }

  const latOffset = (((hash & 255) / 255) - 0.5) * 1.15;
  const lngOffset = ((((hash >> 8) & 255) / 255) - 0.5) * 1.35;
  return { lat: centroid[0] + latOffset, lng: centroid[1] + lngOffset };
}

function getSelectedMapFeatureData(collections, plannedCollections = buildPlannedCoverageCollections()) {
  if (!state.selectedMapFeature) return null;
  const { kind, key } = state.selectedMapFeature;
  if (kind === "country") {
    const item = collections.countries.get(key);
    const plannedItem = plannedCollections.countries.get(key);
    const worldFeature = state.geoData.world?.features?.find(feature => getWorldFeatureKey(feature) === key) || null;
    const label = item?.label || plannedItem?.label || getGeoFeatureCountryLabelPt(worldFeature, key);
    const trips = item?.trips || [];
    return {
      kind,
      key,
      title: label,
      subtitle: "Território",
      modalTitle: `Viagens em ${label}`,
      modalSubtitle: "País visitado",
      trips,
      plans: plannedItem?.plans || []
    };
  }
  if (kind === "region") {
    const item = collections.regions.get(key);
    const plannedItem = plannedCollections.regions.get(key);
    if (!item && !plannedItem) return null;
    const label = item?.label || plannedItem?.label || key.toUpperCase();
    return {
      kind,
      key,
      title: label,
      subtitle: "UF",
      modalTitle: `Viagens em ${label}`,
      modalSubtitle: "UF brasileira visitada",
      trips: item?.trips || [],
      plans: plannedItem?.plans || []
    };
  }
  if (kind === "city") {
    const item = collections.cities.get(key);
    const plannedItem = plannedCollections.cities.get(key);
    if (!item && !plannedItem) return null;
    const label = item?.label || plannedItem?.label || plannedItem?.city || "Cidade";
    return {
      kind,
      key,
      title: label,
      subtitle: "Cidade",
      modalTitle: `Viagens em ${label}`,
      modalSubtitle: "Cidade visitada",
      trips: item?.trips || [],
      plans: plannedItem?.plans || []
    };
  }
  return null;
}

/* The world has no end sideways; above and below there is only sea. In UFs the map stays around Brazil. */
function limitMap() {
  const map = state.map, brazil = L.latLngBounds([-34, -74], [5.5, -34.5]), states = state.mapDetail === "states";
  // Straight on the options: the setters start an animation that would swallow the framing that comes next.
  map.options.minZoom = 0;
  const room = MapLook.framing(), free = map.getSize().y - room.top - room.bottom;
  // Dragging past the poles or away from Brazil slides back.
  state.mapReach = states ? [[-34, 6], [-75, -34]] : [[-62, 76], [-Infinity, Infinity]];
  map.options.minZoom = states ? map.getBoundsZoom(brazil, false, L.point(room.left + room.right, room.top + room.bottom)) : Math.max(0.75, Math.floor(Math.log2(Math.max(free, 200) / 190) * 4) / 4);
  map.fire("zoomlevelschange");
}
function updateMapViewport(points) {
  if (!state.map || !points.length) return;
  const fit = () => {
    const bounds = L.latLngBounds(points.map(point => [point.lat, point.lng]));
    if (bounds.isValid()) {
      state.map.invalidateSize();
      limitMap();
      const room = MapLook.framing();
      const pins = state.mapDetail === "cities" ? 26 : 0;
      state.mapFitted = { points, size: state.map.getSize() };
      // The whole of what was visited always fits, and one world is enough to fill the width.
      if (state.mapDetail !== "states") {
        state.map.options.minZoom = 0;
        const whole = state.map.getBoundsZoom(bounds, false, L.point(room.left + room.right + pins * 2, room.top + room.bottom + pins));
        state.map.options.minZoom = Math.max(0.5, Math.min(whole, Math.floor(Math.log2(state.map.getSize().x / 256) * 4) / 4));
        state.map.fire("zoomlevelschange");
      }
      state.map.fitBounds(bounds, { animate: false, maxZoom: 6, paddingTopLeft: [room.left + pins, room.top + pins], paddingBottomRight: [room.right + pins, room.bottom] });
    }
  };
  fit();
  clearTimeout(state.mapFitTimer);
  state.mapFitTimer = setTimeout(fit, 120);
}

function buildLocationDraft(location = {}) {
  const country = normalizeCountryValue(location.country || "Brasil");
  const region = normalizeRegionValue(location.region || location.uf || "", country);
  return {
    country,
    region,
    uf: isBrazilCountry(country) ? region : "",
    city: cleanTextValue(location.city || ""),
    destinationDays: normalizeDestinationDays(location.destinationDays),
    hasConfirmedCoords: !!location.hasConfirmedCoords,
    lat: TravelHubModel.number(location.lat),
    lng: TravelHubModel.number(location.lng),
    stopId: location.stopId || location.id,
    stopStart: location.stopStart || location.startDate || "",
    stopEnd: location.stopEnd || location.endDate || "",
    stopDateOverride: location.stopDateOverride === true,
    connection: location.connection === true,
    stopMetadata: location.stopMetadata
  };
}

function normalizeDestinationDays(value) {
  const parsed = safeParseFloat(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.max(1, Math.round(parsed)) : null;
}

function switchView(view) {
  if (view === "editor") { Journeys.open(); return; }
  if (Journeys.isEditing() && view !== "journey-editor" && !Journeys.closeEditor()) return;
  if (state.activeView !== "journey-editor") Pages.leave();
  state.activeView = view;
  document.querySelectorAll(".view").forEach(element => element.classList.toggle("active", element.id === `view-${view}`));
  document.querySelectorAll(".nav-item").forEach(button => {
    const active = button.dataset.view === view;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
  });
  document.querySelector(".content").scrollTop = 0;
  document.body.classList.toggle("journey-editor-open", view === "journey-editor");
  document.body.classList.toggle("trip-open", view === "trip");
  Pages.arrive(view, view === "trip" ? Journeys.current() : "");
  if (view === "calendar") Calendar.open();
  if (view === "map") {
    MapLook.open();
    setTimeout(() => {
      initMap();
      if (state.map) {
        state.map.invalidateSize();
        renderMapLayer();
      }
    }, 240);
  }
}

function renderAll() {
  renderHome();
  renderMapLayer();
  refreshIcons();
}

function initMap() {
  if (!window.L || !document.getElementById("map")) {
    state.errors.geo = "Mapa parcial: a biblioteca do mapa não carregou agora.";
      return;
  }
  ensureMapGeoData();
  if (state.map) {
    state.map.invalidateSize();
    renderMapLayer();
    return;
  }
  state.map = L.map("map", {
    zoomControl: false, minZoom: 1, zoomSnap: 0.25, worldCopyJump: true, inertia: false, scrollWheelZoom: true, wheelPxPerZoomLevel: 120,
    renderer: L.canvas({ padding: 0.5 }), attributionControl: true }).setView([-15.5, -52], 3);
  state.map.createPane("coveragePane");
  state.map.createPane("cityPane");
  state.map.createPane("labelPane").style.zIndex = 620;
  state.map.getPane("coveragePane").style.zIndex = 420;
  state.map.getPane("cityPane").style.zIndex = 600;
  // Names always read above the pins.
  state.map.getPane("tooltipPane").style.zIndex = 700;
  // Draws one more screen around the visible one, so dragging never shows an empty side.
  state.mapRenderer = L.svg({ pane: "coveragePane", padding: 1 });
  L.control.zoom({ position: "bottomright", zoomInTitle: "Aproximar", zoomOutTitle: "Afastar" }).addTo(state.map);
  const scale = L.control({ position: "bottomleft" });
  scale.onAdd = () => Object.assign(document.createElement("div"), { id: "map-scale", className: "map-scale" });
  scale.addTo(state.map);
  state.map.on("click", () => {
    clearMapSelection();
  });
  // One label at a time, and none after the pointer leaves the map.
  let shownLabel = null;
  const hideLabel = () => { if (shownLabel) state.map.closeTooltip(shownLabel); shownLabel = null; };
  state.map.on("tooltipopen", event => { if (shownLabel !== event.tooltip) hideLabel(); shownLabel = event.tooltip; });
  state.map.on("movestart", hideLabel);
  state.map.getContainer().addEventListener("mouseleave", hideLabel);
  // Only the city markers change with the zoom; the countries stay as they are.
  let compact = state.map.getZoom() <= 3;
  state.map.on("zoomend", () => {
    const next = state.map.getZoom() <= 3;
    if (next !== compact && state.mapDetail === "cities") renderMapLayer(true);
    compact = next;
  });
  state.map.on("dragend", () => {
    const room = MapLook.framing(), seen = L.point(state.map.getSize().x / 2, (room.top + state.map.getSize().y - room.bottom) / 2), at = state.map.containerPointToLatLng(seen);
    const [[south, north], [west, east]] = state.mapReach, home = [clamp(at.lat, south, north), clamp(at.lng, west, east)];
    if (home[0] !== at.lat || home[1] !== at.lng) state.map.panBy(state.map.latLngToContainerPoint(home).subtract(seen));
  });
  state.map.on("moveend", () => MapLook.arrange(state.map));
  // Another size is another screen: frame again.
  state.map.on("resize", () => {
    const { points, size } = state.mapFitted || {}, now = state.map.getSize();
    // The bar of the phone's browser comes and goes: only a real change counts.
    if (points && now.x && (Math.abs(now.x - size.x) > 24 || Math.abs(now.y - size.y) > 130)) { state.mapFitted.size = now; MapLook.open(); updateMapViewport(points); }
  });
  MapLook.ground(state.map);
  renderMapLayer();
}

/* Where you are going is a star of four points. Over a city already visited it stands on the corner, so the number is still read. */
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1Q13.9 10.1 23 12 13.9 13.9 12 23 10.1 13.9 1 12 10.1 10.1 12 1Z"/></svg>';
function createStarIcon(corner) {
  const size = (state.map?.getZoom?.() || 4) <= 3 ? 22 : 30, shift = corner ? size * .45 : 0;
  return L.divIcon({ className: "atlas-marker-icon plan", html: STAR, iconSize: [size, size], iconAnchor: [size / 2 - shift, size / 2 + shift] });
}
/* The largest piece of a place: its middle, where the name sits, and its corners. */
function middleOf(feature) {
  const { type, coordinates } = feature.geometry; let best = 0, middle = null;
  (type === "Polygon" ? [coordinates] : coordinates).forEach(([ring]) => {
    let area = 0, x = 0, y = 0;
    ring.forEach(([a, b], index) => { const [c, d] = ring[(index + 1) % ring.length], cross = a * d - c * b; area += cross; x += (a + c) * cross; y += (b + d) * cross; });
    if (Math.abs(area) > best) { best = Math.abs(area); middle = { lat: y / (3 * area), lng: x / (3 * area), ring }; }
  });
  const lngs = middle.ring.map(point => point[0]), lats = middle.ring.map(point => point[1]);
  return { lat: middle.lat, lng: middle.lng, corners: [{ lat: Math.min(...lats), lng: Math.min(...lngs) }, { lat: Math.max(...lats), lng: Math.max(...lngs) }] };
}
/* The shades of blue, with how many moments each one means. */
function mapScaleMarkup(max) {
  const middle = Math.round((1 + max) / 2), steps = [0, .1, .25, .5, .75, 1].map(step => `${getIntensityColor(1 + (max - 1) * step, max)} ${step * 100}%`);
  const ticks = max > 1 ? [...new Set([max, middle, 1])] : [];
  const scale = ticks.length ? `<b>Momentos</b><div class="scale"><i style="background:linear-gradient(to top, ${steps.join(", ")})"></i><ol>${ticks.map(tick => `<li style="bottom:${(tick - 1) / (max - 1) * 100}%">${tick}</li>`).join("")}</ol></div>` : '<span><i class="many"></i>Já fui</span>';
  return `${scale}<span><i class="planned"></i>Vou</span>`;
}
function createAtlasMarkerIcon(label, variant, size) {
  const safeLabel = label ? escapeHtml(String(label)) : "";
  const compact = !!state.map && state.map.getZoom() <= 3;
  return L.divIcon({
    className: `atlas-marker-icon ${variant || "city"} ${compact ? "compact" : ""}`.trim(),
    html: `<span class="atlas-marker-dot">${safeLabel}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  });
}

function getAtlasMarkerSize(weight, maxWeight, mode = "city") {
  const zoom = state.map?.getZoom?.() || 4;
  const compact = zoom <= 3;
  if (weight < 2) return compact ? 12 : 16;
  const ratio = maxWeight ? weight / maxWeight : 1;
  return compact ? Math.round(14 + ratio * 10) : Math.round(24 + ratio * 14);
}

function renderMapLayer(preserveViewport = false) {
  if (!state.map) return;
  if (state.mapLayer) state.map.removeLayer(state.mapLayer);
  state.mapLayer = L.layerGroup();
  MapLook.level(state.map);
  const names = [];

  const cityMode = state.mapDetail === "cities";
  const collections = buildMapCollections();
  const plannedCollections = buildPlannedCoverageCollections();
  const viewportPoints = [];
  const maxCountryTrips = Math.max(...[...collections.countries.values()].map(item => item.trips.length), 1);
  const maxRegionTrips = Math.max(...[...collections.regions.values()].map(item => item.trips.length), 1);
  const hasBrazilStateLayer = !!state.geoData.brazil?.features?.length;
  const brazilChoroplethActive = hasBrazilStateLayer && state.mapDetail !== "countries";

  const turned = turn => coords => L.latLng(coords[1], coords[0] + turn);
  const baseLayer = L.layerGroup();
  const cityMarkerLayer = L.layerGroup();
  const planLayer = L.layerGroup();

  const dimCity = key => hasMapSelection("city") && !isMapFeatureSelected("city", key) ? 0.35 : 1;
  const draw = turns => {
  try {
    if (state.geoData.world?.features?.length) {
      turns.forEach(turn => {
      const worldLayer = L.geoJSON(state.geoData.world, { smoothFactor: .5,
        coordsToLatLng: turned(turn), renderer: state.mapRenderer,
        pane: "coveragePane",
        style: feature => {
          const key = getWorldFeatureKey(feature);
          const item = collections.countries.get(key);
          const plannedItem = plannedCollections.countries.get(key);
          const tripsCount = item?.trips.length || 0;
          const visited = tripsCount > 0;
          const plannedCount = plannedItem?.plans.length || 0;
          const hasPlanned = plannedCount > 0;
          const isFirstPlanned = hasPlanned && !visited && !cityMode;
          const isBrazil = key === "brazil";
          const highlightBrazilShape = isBrazil && brazilChoroplethActive;
          const selected = isMapFeatureSelected("country", key);
          const dimmed = hasMapSelection("country") && !selected;
          const fillColor = isFirstPlanned
                ? MAP_COLORS.planned
                : highlightBrazilShape
                  ? MAP_COLORS.land
                  : (visited ? (cityMode ? MAP_COLORS.land : getIntensityColor(tripsCount, maxCountryTrips, "country")) : MAP_COLORS.land);
          return {
            color: selected ? MAP_COLORS.selected : !cityMode && (visited || hasPlanned) ? "#ffffff" : MAP_COLORS.border,
            weight: selected ? 2 : 1,
            fillColor: dimmed && (visited || hasPlanned) ? quietColor(fillColor) : fillColor,
            fillOpacity: 1,
            opacity: 1,
            dashArray: null
          };
        },
        onEachFeature: (feature, layer) => {
          const key = getWorldFeatureKey(feature);
          const item = collections.countries.get(key);
          const tripsCount = item?.trips.length || 0;
          const visited = tripsCount > 0;
          const plannedCount = plannedCollections.countries.get(key)?.plans.length || 0;
          const hasPlanned = plannedCount > 0;
          const paint = on => {
            if (on) layer.setStyle({ fillColor: cityMode || !(visited || hasPlanned) ? MAP_COLORS.touch : visited ? MAP_COLORS.hover : MAP_COLORS.hoverPlanned });
            else worldLayer?.resetStyle(layer);
          };
          const label = visited ? getCountryLabelPt(key, item.label || feature.properties?.name || "País", feature.properties?.iso2 || "") : getGeoFeatureCountryLabelPt(feature, key);
          layer.bindTooltip(
            visited || hasPlanned
              ? `<b>${escapeHtml(label)}</b><br>${(tripsCount ? item?.connection ? "só conexão" : formatCountLabel(getJourneyCount(item?.trips || []), "momento", "momentos") : "")}${hasPlanned ? `${tripsCount ? "<br>" : ""}${formatCountLabel(plannedCount, "planejado", "planejados")}` : ""}`
              : `<b>${escapeHtml(label)}</b>`,
            { sticky: true }
          );
          if (!cityMode && (visited || hasPlanned)) {
            layer.on("click", event => {
              L.DomEvent.stopPropagation(event);
              focusMapSelection("country", key);
            });
          }
          layer.on("mouseover", () => { paint(true); if (!cityMode) MapLook.light(key); });
          layer.on("mouseout", () => { paint(false); if (!cityMode) MapLook.light(); });
          if (visited || hasPlanned) {
            if (state.mapDetail === "countries" && !turn) {
              names.push({ kind: "country", key, name: label, count: item?.connection ? "" : tripsCount, soon: !visited, paint, weight: tripsCount, ...middleOf(feature) });
              // The main land of a country fits; far islands and Alaska do not pull the map.
              viewportPoints.push(...middleOf(feature).corners);
            }
          }
        }
      });
      // Each level shows only itself: the states are Brazil alone.
      if (state.mapDetail !== "states") worldLayer.addTo(baseLayer);
      });

      if (brazilChoroplethActive && cityMode) {
        const brazilFrame = {
          type: "FeatureCollection",
          features: state.geoData.world.features.filter(feature => getWorldFeatureKey(feature) === "brazil")
        };
        turns.forEach(turn => L.geoJSON(brazilFrame, { smoothFactor: .5,
          coordsToLatLng: turned(turn), renderer: state.mapRenderer,
          pane: "coveragePane",
          style: {
            color: "#b9b5a7",
            weight: 1.6,
            fillOpacity: 0,
            opacity: 1
          }
        }).addTo(baseLayer));
      }
    }
  } catch (error) {
    state.errors.geo = "A camada de países não renderizou, mas as cidades continuam disponíveis.";
  }

  try {
    if (hasBrazilStateLayer && state.mapDetail !== "countries") turns.forEach(turn => {
      let brazilLayer;
      brazilLayer = L.geoJSON(state.geoData.brazil, { smoothFactor: .5,
        coordsToLatLng: turned(turn), renderer: state.mapRenderer,
        pane: "coveragePane",
        style: feature => {
          const key = getBrazilFeatureKey(feature);
          const item = collections.regions.get(key);
          const plannedItem = plannedCollections.regions.get(key);
          const tripsCount = item?.trips.length || 0;
          const visited = tripsCount > 0;
          const plannedCount = plannedItem?.plans.length || 0;
          const hasPlanned = plannedCount > 0;
          const isFirstPlanned = hasPlanned && !visited && !cityMode;
          const selected = isMapFeatureSelected("region", key);
          const dimmed = hasMapSelection("region") && !selected;
          const fillColor = isFirstPlanned
                ? MAP_COLORS.planned
                : (visited ? (cityMode ? MAP_COLORS.land : getIntensityColor(tripsCount, maxRegionTrips, "state")) : MAP_COLORS.land);
          return {
            stroke: true,
            color: selected ? MAP_COLORS.selected : !cityMode && (visited || hasPlanned) ? "#ffffff" : MAP_COLORS.border,
            weight: selected ? 2 : 1,
            fillColor: dimmed && (visited || hasPlanned) ? quietColor(fillColor) : fillColor,
            fillOpacity: 1,
            opacity: 1,
            dashArray: null
          };
        },
        onEachFeature: (feature, layer) => {
          const key = getBrazilFeatureKey(feature);
          const item = collections.regions.get(key);
          const tripsCount = item?.trips.length || 0;
          const plannedCount = plannedCollections.regions.get(key)?.plans.length || 0;
          const hasPlanned = plannedCount > 0;
          const paint = on => {
            if (on) layer.setStyle({ fillColor: cityMode || !(tripsCount || hasPlanned) ? MAP_COLORS.touch : tripsCount ? MAP_COLORS.hover : MAP_COLORS.hoverPlanned });
            else brazilLayer?.resetStyle(layer);
          };
          const regionLabel = item?.label || feature.properties?.name || feature.properties?.sigla || "UF";
          if (state.mapDetail === "states") {
            const bounds = layer.getBounds();
            if (bounds.isValid()) viewportPoints.push(bounds.getSouthWest(), bounds.getNorthEast());
            if (tripsCount || hasPlanned) names.push({ kind: "region", key, name: feature.properties?.sigla || regionLabel, count: item?.connection ? "" : tripsCount, soon: !tripsCount, paint, weight: tripsCount, ...middleOf(feature) });
          }
          layer.bindTooltip(
            tripsCount || hasPlanned
              ? `<b>${escapeHtml(stateName(regionLabel))}</b><br>${(tripsCount ? item?.connection ? "só conexão" : formatCountLabel(getJourneyCount(item?.trips || []), "momento", "momentos") : "")}${hasPlanned ? `${tripsCount ? "<br>" : ""}${formatCountLabel(plannedCount, "planejado", "planejados")}` : ""}`
              : `<b>${escapeHtml(stateName(regionLabel))}</b>`,
            { sticky: true }
          );
          layer.on("mouseover", () => { paint(true); if (!cityMode) MapLook.light(key); });
          layer.on("mouseout", () => { paint(false); if (!cityMode) MapLook.light(); });
          if (!cityMode && (tripsCount || hasPlanned)) {
            layer.on("click", event => {
              L.DomEvent.stopPropagation(event);
              focusMapSelection("region", key);
            });
          }
        }
      });
      brazilLayer.addTo(baseLayer);
    });
  } catch (error) {
    state.errors.geo = "A camada de UFs não renderizou, mas as cidades continuam disponíveis.";
  }

  if (cityMode) {
      const cityGroups = Array.from(collections.cities.entries()).map(([key, item]) => ({ ...item, key }));
      const maxCity = Math.max(...cityGroups.map(group => group.trips.length), 1);
      cityGroups.forEach(group => {
        const seedTrip = group.trips.find(trip => Number.isFinite(trip.lat) && Number.isFinite(trip.lng)) || group.trips[0] || group;
        const coords = getMapCoordinates(seedTrip || group);
        if (!coords) return;
        viewportPoints.push(coords);
        const markerSize = getAtlasMarkerSize(group.trips.length, maxCity, "city");
        turns.forEach(turn => {
          const dot = L.marker([coords.lat, coords.lng + turn], {
          pane: "cityPane",
          title: group.label,
          zIndexOffset: -10 * markerSize,
          opacity: dimCity(group.key),
          icon: createAtlasMarkerIcon(group.trips.length > 1 && !group.connection ? group.trips.length : "", group.connection ? "city via" : "city", markerSize)
        }).bindTooltip(`<b>${escapeHtml(group.label)}</b><br>${group.connection ? "só conexão" : formatCountLabel(getJourneyCount(group.trips), "momento", "momentos")}`)
          .on("click", () => focusMapSelection("city", group.key))
          .on("mouseover", () => MapLook.light(group.key)).on("mouseout", () => MapLook.light())
          .addTo(cityMarkerLayer);
          if (!turn) names.push({ kind: "city", key: group.key, name: group.label.split(",")[0], count: "", weight: group.trips.length, r: markerSize / 2, dot, ...coords });
        });
      });
  }

  if (cityMode) {
      plannedCollections.cities.forEach((item, key) => {
        const coords = getMapCoordinates(item);
        if (!coords) return;
        viewportPoints.push(coords);
        const choose = () => item.plans.length === 1 && !collections.cities.has(key) ? Journeys.detail(item.plans[0].id) : focusMapSelection("city", key);
        if (!collections.cities.has(key) && turns.includes(0)) names.push({ kind: "city", key, name: item.label.split(",")[0], count: "", going: true, weight: 1, r: 11, choose, ...coords });
        turns.forEach(turn => L.marker([coords.lat, coords.lng + turn], {
          pane: "cityPane",
          title: item.label,
          opacity: dimCity(key),
          icon: createStarIcon(collections.cities.has(key))
        }).bindTooltip(`<b>${escapeHtml(item.label)}</b><br>${escapeHtml(item.plans.map(plan => plan.name).join(", "))}`)
          .on("click", choose)
          .on("mouseover", () => MapLook.light(key)).on("mouseout", () => MapLook.light())
          .addTo(planLayer));
      });
  }
  };
  draw([0]);

  renderCoverageSidebar(collections);
  // UFs and countries have a scale over the map; cities have their symbols under it.
  const legend = document.getElementById("map-legend"), scale = document.getElementById("map-scale");
  legend.hidden = !cityMode;
  scale.hidden = cityMode;
  if (cityMode) legend.innerHTML = `<span><i class="many round"></i>Já fui</span>${[...collections.cities.values()].some(city => city.connection) ? '<span><i class="via"></i>Só conexão</span>' : ''}<span class="star">${STAR}Vou</span>`;
  else scale.innerHTML = mapScaleMarkup(state.mapDetail === "states" ? maxRegionTrips : maxCountryTrips);
  document.getElementById("map-side-copy").hidden = !state.errors.geo;
  document.getElementById("map-side-copy").textContent = state.errors.geo ? "Parte do mapa não carregou." : "";

  baseLayer.addTo(state.mapLayer);
  if (cityMode) {
    cityMarkerLayer.addTo(state.mapLayer);
  }
  planLayer.addTo(state.mapLayer);

  state.mapLayer.addTo(state.map);
  // The same world once more on each side, so it never ends. It comes after the first paint, to open fast.
  const shown = state.mapLayer;
  if (state.mapDetail !== "states") setTimeout(() => { if (state.mapLayer === shown) draw([-360, 360]); }, 120);
  const city = state.selectedMapFeature?.kind === "city" && (collections.cities.get(state.selectedMapFeature.key) || plannedCollections.cities.get(state.selectedMapFeature.key));
  const cityCoords = city && getMapCoordinates(city.trips?.find(trip => Number.isFinite(trip.lat)) || city);
  MapLook.names(state.map, names.sort((a, b) => isMapFeatureSelected(b.kind, b.key) - isMapFeatureSelected(a.kind, a.key) || b.weight - a.weight).map(item => ({ r: 0, ...item, chosen: isMapFeatureSelected(item.kind, item.key), open: item.choose || (() => focusMapSelection(item.kind, item.key)) })));
  MapLook.light();
  if (!preserveViewport) updateMapViewport(cityCoords ? [cityCoords] : state.mapBrazil ? [{ lat: 5.3, lng: -74 }, { lat: -33.8, lng: -34.8 }] : viewportPoints);
}

function getDestinationDaysForRows(group, rows, mode) {
  const journey = Journeys.find(group.journeyId || group.id);
  if (mode === "countries" && journey && new Set(journey.locations.map(stop => stop.country)).size === 1) return TravelHubModel.travelDays(journey);
  return rows.reduce((sum, row) => sum + (row.destinationDays ?? 0), 0);
}

function buildYearlyTravelStats(trips) {
  const stats = new Map();
  getJourneyGroups(trips).forEach(group => {
    const start = normalizeDateValue(group.startDate);
    const numericYear = Number.parseInt(start ? start.slice(0, 4) : group.year, 10);
    if (!Number.isInteger(numericYear)) return;
    if (!stats.has(numericYear)) stats.set(numericYear, { year: numericYear, trips: 0, days: 0 });
    const item = stats.get(numericYear);
    item.trips += 1;
    item.days += getTripTotalDays(group);
  });

  const years = [...stats.keys()].sort((a, b) => a - b);
  if (!years.length) return [];
  for (let year = years[0]; year <= years[years.length - 1]; year += 1) {
    if (!stats.has(year)) stats.set(year, { year, trips: 0, days: 0 });
  }
  return [...stats.values()].sort((a, b) => a.year - b.year);
}

function resetPlanEditor() {
  state.formPlanTags = [];
  state.formPlanArtists = [];
  state.formPlanCompanions = [];
  state.formPlanCities = [];
  state.currentPlanDraftItinerary = null;
  ["plan-name", "plan-start", "plan-end"].forEach(id => { document.getElementById(id).value = ""; });
  document.getElementById("plan-message").textContent = "";
}

function renderItineraryTable(itinerary, editable, startDate, endDate) {
  const days = itinerary.days.length ? itinerary.days : getDaysBetween(startDate, endDate);
  if (!days.length && !itinerary.notes) return `<div class="inline-note">Sem roteiro diário cadastrado.</div>`;
  if (!days.length && itinerary.notes) return `<div class="detail-note-box"><strong>Observação salva</strong><p>${escapeHtml(itinerary.notes)}</p></div>`;
  if (!editable || window.matchMedia("(max-width: 768px)").matches) {
    return renderItineraryMobileCards(itinerary, editable, days);
  }

  let html = `<div class="itinerary-container"><table class="itinerary-table"><thead><tr><th class="itinerary-corner"></th>`;
  days.forEach(day => {
    html += `<th class="itinerary-th"><span class="itinerary-day-name">${escapeHtml(formatWeekdayShort(day))}</span><span class="itinerary-day-date">${escapeHtml(formatDayLabel(day))}</span></th>`;
  });
  html += `</tr></thead><tbody>`;

  ITINERARY_SLOTS.forEach(slot => {
    html += `<tr><td class="itinerary-row-label">${slot.label}</td>`;
    days.forEach((day, index) => {
      const value = itinerary.slots?.[day]?.[slot.key] || "";
      if (editable) {
        html += `<td class="itinerary-td"><textarea class="itinerary-input" id="draft-${slot.key}-${index}" placeholder="Ex: chegada, praia, jantar...">${escapeHtml(value)}</textarea></td>`;
      } else {
        html += `<td class="itinerary-td"><div class="itinerary-output ${value ? "" : "empty"}"><span class="itinerary-output-text">${value ? escapeHtml(value) : ""}</span></div></td>`;
      }
    });
    html += `</tr>`;
  });
  html += `</tbody></table></div>`;
  if (itinerary.notes) html += `<div class="inline-note">${escapeHtml(itinerary.notes)}</div>`;
  return html;
}

function renderItineraryMobileCards(itinerary, editable, days) {
  let html = `<div class="itinerary-mobile-list">`;
  days.forEach((day, index) => {
    html += `
      <section class="itinerary-day-card">
        <div class="itinerary-day-card-header">
          <span class="itinerary-day-name">${escapeHtml(formatWeekdayShort(day))}</span>
          <span class="itinerary-day-date">${escapeHtml(formatDayLabel(day))}</span>
        </div>
    `;
    ITINERARY_SLOTS.forEach(slot => {
      const value = itinerary.slots?.[day]?.[slot.key] || "";
      html += `<div class="itinerary-mobile-slot"><span class="itinerary-mobile-label">${escapeHtml(slot.label)}</span>`;
      if (editable) {
        html += `<textarea class="itinerary-input" id="draft-${slot.key}-${index}" placeholder="Ex: chegada, praia, jantar...">${escapeHtml(value)}</textarea>`;
      } else {
        html += `<div class="itinerary-output ${value ? "" : "empty"}"><span class="itinerary-output-text">${value ? escapeHtml(value) : ""}</span></div>`;
      }
      html += `</div>`;
    });
    html += `</section>`;
  });
  html += `</div>`;
  if (itinerary.notes) html += `<div class="inline-note">${escapeHtml(itinerary.notes)}</div>`;
  return html;
}

function gerarGradeRoteiro() {
  const tripName = document.getElementById("plan-name").value.trim();
  const primaryLocation = state.formPlanCities
    .map(location => buildLocationDraft(location))
    .find(location => location.city) || {};
  const city = primaryLocation.city || "";
  const startDate = document.getElementById("plan-start").value;
  const endDate = document.getElementById("plan-end").value;
  const message = document.getElementById("plan-message");

  if (!startDate || !endDate) {
    message.textContent = "Escolha as datas para montar o roteiro.";
    return;
  }
  if (endDate < startDate) {
    message.textContent = "A data final precisa ser igual ou posterior à data inicial.";
    return;
  }

  const days = getDaysBetween(startDate, endDate);
  const itinerary = normalizeDraftItineraryForDates(state.currentPlanDraftItinerary, startDate, endDate);
  const planLabel = tripName || city;
  openPlanItineraryDraftModal(itinerary, startDate, endDate, planLabel);
  message.textContent = "";
}

function normalizeDraftItineraryForDates(source, startDate, endDate) {
  const days = [...new Set([...getDaysBetween(startDate, endDate), ...(source?.days || [])])].sort();
  return { days, slots: Object.fromEntries(days.map(day => [day, { manha: "", tarde: "", noite: "", ...source?.slots?.[day] }])), notes: source?.notes || "" };
}

function openPlanItineraryDraftModal(itinerary, startDate, endDate, planLabel = "") {
  document.getElementById("modal-header").innerHTML = `<h2>Roteiro</h2><p>${escapeHtml([planLabel, formatDateRange(startDate, endDate)].filter(Boolean).join(", "))}</p>`;
  document.getElementById("modal-body").innerHTML = `${renderItineraryTable({ ...itinerary, notes: "" }, true, startDate, endDate)}
    <div class="panel-foot"><button type="button" class="button" onclick="applyPlanItineraryDraft('${startDate}', '${endDate}')">Aplicar roteiro</button></div>`;
  document.getElementById("trip-modal").classList.add("open");
  refreshIcons();
}

function applyPlanItineraryDraft(startDate, endDate) {
  state.currentPlanDraftItinerary = collectDraftItinerary(startDate, endDate);
  closeModal();
  showToast("Roteiro aplicado ao plano.", "success", "Roteiro");
}

function closeModal() {
  document.getElementById("trip-modal").classList.remove("open");
}

function collectDraftItinerary(startDate, endDate) {
  const days = getDaysBetween(startDate, endDate);
  const slots = createEmptySlots(days);
  days.forEach((day, index) => {
    ITINERARY_SLOTS.forEach(slot => {
      const field = document.getElementById(`draft-${slot.key}-${index}`);
      if (field) slots[day][slot.key] = field.value.trim();
    });
  });
  return { days, slots, notes: "" };
}

function createEmptySlots(days) {
  return days.reduce((acc, day) => {
    acc[day] = { manha: "", tarde: "", noite: "" };
    return acc;
  }, {});
}

function getTripTotalDays(trip) {
  const journey = Journeys.find(trip.journeyId || trip.id);
  return journey ? TravelHubModel.travelDays(journey) : TravelHubModel.days(trip.startDate, trip.endDate).length;
}

function getDaysBetween(startDate, endDate) {
  if (!startDate || !endDate) return [];
  const start = parseDateSafe(startDate);
  const end = parseDateSafe(endDate);
  if (!start || !end || end < start) return [];
  const days = [];
  const current = new Date(start);
  while (current <= end) {
    days.push(current.toISOString().slice(0, 10));
    current.setDate(current.getDate() + 1);
  }
  return days;
}

function parseDateSafe(value) {
  if (!value) return null;
  const normalized = normalizeDateValue(value);
  if (!normalized) return null;
  return new Date(`${normalized}T12:00:00`);
}

function normalizeDateValue(value) {
  const input = String(value || "").trim();
  if (!input) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(input)) return input.slice(0, 10);

  const ddmmyyyy = input.match(/^(\d{2})\/(\d{2})\/(\d{2,4})$/);
  if (ddmmyyyy) {
    let year = ddmmyyyy[3];
    if (year.length === 2) year = `20${year}`;
    return `${year}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;
  }

  const parsed = new Date(input);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return "";
}

function formatDateRange(startDate, endDate) {
  if (!startDate) return "Datas a definir";
  if (!endDate || endDate === startDate) return formatDateShort(startDate);
  const start = formatDateShort(startDate);
  return `${startDate.slice(0, 4) === endDate.slice(0, 4) ? start.slice(0, 5) : start} a ${formatDateShort(endDate)}`;
}

function formatDateShort(value) {
  const normalized = normalizeDateValue(value);
  if (!normalized) return "Sem data";
  const [year, month, day] = normalized.split("-");
  return `${day}/${month}/${year}`;
}

function formatDayLabel(value) {
  const normalized = normalizeDateValue(value);
  if (!normalized) return value || "Dia";
  const date = new Date(`${normalized}T12:00:00`);
  const months = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  return `${date.getDate()} ${months[date.getMonth()]}`;
}

function formatWeekdayShort(value) {
  const normalized = normalizeDateValue(value);
  if (!normalized) return "Dia";
  const date = new Date(`${normalized}T12:00:00`);
  const weekdays = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"];
  return weekdays[date.getDay()];
}

function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
