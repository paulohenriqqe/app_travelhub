/* The route: each city takes some days and the next one starts the day after.
   Entering by one city and leaving from another is just the first and last row. */
const JourneyRoute = (() => {
  const DAY = 86400000;
  const shift = (iso, days) => new Date(Date.parse(iso) + days * DAY).toISOString().slice(0, 10);
  const span = (start, end) => Math.round((Date.parse(end || start) - Date.parse(start)) / DAY) + 1;
  const stays = stops => stops.filter(stop => !stop.connection);
  const daysOf = stop => stop.connection ? 0 : stop.stopDateOverride && stop.stopStart ? span(stop.stopStart, stop.stopEnd) : stop.destinationDays || (stop.stopStart ? span(stop.stopStart, stop.stopEnd) : null);

  /* A connection takes no day: the next city starts where the previous one ended. */
  const passing = stop => ({ ...stop, destinationDays: null, stopStart: '', stopEnd: '', stopDateOverride: false });

  /* Exact dates chosen by hand stay put; everything else follows the previous city. */
  function chain(stops, tripStart) {
    let next = tripStart || '';
    return stops.map(stop => {
      if (stop.connection) return passing(stop);
      if (stop.stopDateOverride && stop.stopStart) {
        next = shift(stop.stopEnd || stop.stopStart, 1);
        return { ...stop, destinationDays: stop.destinationDays || span(stop.stopStart, stop.stopEnd) };
      }
      const days = daysOf(stop);
      if (!days || !next) { next = ''; return { ...stop, stopStart: '', stopEnd: '', stopDateOverride: false }; }
      const start = next, end = shift(start, days - 1);
      next = shift(end, 1);
      return { ...stop, destinationDays: days, stopStart: start, stopEnd: end, stopDateOverride: false };
    });
  }
  /* Saved dates that already follow each other keep flowing; gaps were deliberate. */
  function markFixedDates(stops, tripStart) {
    let expected = tripStart || '';
    return stops.map(stop => {
      if (stop.connection) return passing(stop);
      const fixed = Boolean(stop.stopStart) && (stop.stopStart !== expected || Boolean(stop.destinationDays) && stop.destinationDays !== span(stop.stopStart, stop.stopEnd));
      expected = stop.stopStart ? shift(stop.stopEnd || stop.stopStart, 1) : '';
      return { ...stop, stopDateOverride: fixed };
    });
  }
  function summary(stops, tripStart, tripEnd) {
    const total = tripStart ? span(tripStart, tripEnd) : null;
    const used = stops.reduce((sum, stop) => sum + (daysOf(stop) || 0), 0);
    const last = stops.reduce((max, stop) => [max, stop.stopEnd || stop.stopStart || ''].sort().at(-1), '');
    return { total, used, open: stays(stops).filter(stop => !daysOf(stop)).length, left: total == null ? null : total - used,
      over: total != null && last > (tripEnd || tripStart) ? span(tripEnd || tripStart, last) - 1 : 0, last };
  }
  /* Shares the remaining days between the cities that still have none. */
  function distribute(stops, tripStart, tripEnd) {
    const { open, left } = summary(stops, tripStart, tripEnd);
    if (!open || left == null || left < open) return chain(stops, tripStart);
    let extra = left % open;
    const each = Math.floor(left / open);
    return chain(stops.map(stop => stop.connection || daysOf(stop) ? stop : { ...stop, destinationDays: each + (extra-- > 0 ? 1 : 0) }), tripStart);
  }
  return { shift, span, stays, daysOf, chain, markFixedDates, summary, distribute };
})();
if (typeof module !== 'undefined') module.exports = JourneyRoute;
