/* Days off of who works in the city of São Paulo, for any year: national holidays, the state's (9 July) and the city's (25 January, Corpus Christi).
   The movable ones follow Easter. Carnival is a day off by custom, not by law. */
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
    const sunday = easter(year), on = (text, name) => ({ date: `${year}-${text}`, end: `${year}-${text}`, name }), around = (from, to, name) => ({ date: shift(sunday, from), end: shift(sunday, to), name });
    const list = [on('01-01', 'Ano-Novo'), on('01-25', 'Aniversário de São Paulo'), around(-48, -46, 'Carnaval'), around(-2, -2, 'Sexta-feira Santa'), on('04-21', 'Tiradentes'), on('05-01', 'Dia do Trabalho'),
      around(60, 60, 'Corpus Christi'), on('07-09', 'Revolução de 1932'), on('09-07', 'Independência'), on('10-12', 'Nossa Senhora Aparecida'), on('11-02', 'Finados'), on('11-15', 'Proclamação da República'),
      on('11-20', 'Consciência Negra'), on('12-25', 'Natal')].sort((a, b) => a.date.localeCompare(b.date));
    cache.set(year, list);
    return list;
  }
  return { of, shift, weekday };
})();
if (typeof module !== 'undefined') module.exports = Holidays;
