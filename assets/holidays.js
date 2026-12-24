/* Holidays of who works in the city of São Paulo, for any year: national, state (9 July) and municipal (25 January, Corpus Christi).
   The movable ones follow Easter. Carnival is not a holiday by law; it appears as optional. */
const Holidays = (() => {
  const iso = date => date.toISOString().slice(0, 10);
  const shift = (day, count) => { const date = new Date(`${day}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + count); return iso(date); };
  const weekday = day => new Date(`${day}T00:00:00Z`).getUTCDay();
  function easter(year) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = (h + l - 7 * m + 114) % 31 + 1;
    return iso(new Date(Date.UTC(year, month - 1, day)));
  }
  const cache = new Map();
  function of(year) {
    if (cache.has(year)) return cache.get(year);
    const sunday = easter(year), at = text => `${year}-${text}`;
    const list = [
      [at('01-01'), 'Ano-Novo', 'Nacional'], [at('01-25'), 'Aniversário de São Paulo', 'Cidade de SP'],
      [shift(sunday, -48), 'Carnaval', 'Facultativo'], [shift(sunday, -47), 'Carnaval', 'Facultativo'], [shift(sunday, -46), 'Quarta de Cinzas', 'Facultativo'],
      [shift(sunday, -2), 'Sexta-feira Santa', 'Nacional'], [at('04-21'), 'Tiradentes', 'Nacional'], [at('05-01'), 'Dia do Trabalho', 'Nacional'],
      [shift(sunday, 60), 'Corpus Christi', 'Cidade de SP'], [at('07-09'), 'Revolução de 1932', 'Estado de SP'], [at('09-07'), 'Independência', 'Nacional'],
      [at('10-12'), 'Nossa Senhora Aparecida', 'Nacional'], [at('11-02'), 'Finados', 'Nacional'], [at('11-15'), 'Proclamação da República', 'Nacional'],
      [at('11-20'), 'Consciência Negra', year < 2024 ? 'Cidade de SP' : 'Nacional'], [at('12-25'), 'Natal', 'Nacional']
    ].map(([date, name, level]) => ({ date, name, level })).sort((a, b) => a.date.localeCompare(b.date));
    cache.set(year, list);
    return list;
  }
  const on = day => of(Number(day.slice(0, 4))).find(item => item.date === day);
  const free = day => [0, 6].includes(weekday(day)) || Boolean(on(day));
  /* The days off around a holiday; one working day in the middle counts as a bridge. */
  function stretch(day) {
    let start = day, end = day, bridge = '';
    const grow = () => { while (free(shift(start, -1))) start = shift(start, -1); while (free(shift(end, 1))) end = shift(end, 1); };
    grow();
    if (![start, end].some(edge => [0, 6].includes(weekday(edge)))) {
      if (weekday(shift(end, 2)) === 6) { bridge = shift(end, 1); end = shift(end, 2); }
      else if (weekday(shift(start, -2)) === 0) { bridge = shift(start, -1); start = shift(start, -2); }
      if (bridge) grow();
    }
    const days = Math.round((Date.parse(end) - Date.parse(start)) / 864e5) + 1;
    return { start, end, days, bridge };
  }
  return { of, on, stretch, shift, weekday, easter };
})();
if (typeof module !== 'undefined') module.exports = Holidays;
