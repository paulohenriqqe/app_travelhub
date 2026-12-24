const { test } = require('node:test'), assert = require('node:assert/strict');
const Holidays = require('../assets/holidays.js');
test('the 2027 holidays match the calendar published by the city of São Paulo', () => {
  const dates = Holidays.of(2027).filter(item => item.level !== 'Facultativo').map(item => item.date);
  assert.deepEqual(dates, ['2027-01-01', '2027-01-25', '2027-03-26', '2027-04-21', '2027-05-01', '2027-05-27', '2027-07-09', '2027-09-07', '2027-10-12', '2027-11-02', '2027-11-15', '2027-11-20', '2027-12-25']);
  assert.deepEqual(Holidays.of(2027).filter(item => item.level === 'Facultativo').map(item => item.date), ['2027-02-08', '2027-02-09', '2027-02-10']);
  assert.equal(Holidays.of(2026).find(item => item.name === 'Corpus Christi').date, '2026-06-04');
});
test('long weekends count the weekend and at most one bridge day', () => {
  assert.deepEqual(Holidays.stretch('2027-01-25'), { start: '2027-01-23', end: '2027-01-25', days: 3, bridge: '' });
  assert.deepEqual(Holidays.stretch('2027-05-27'), { start: '2027-05-27', end: '2027-05-30', days: 4, bridge: '2027-05-28' });
  assert.deepEqual(Holidays.stretch('2027-09-07'), { start: '2027-09-04', end: '2027-09-07', days: 4, bridge: '2027-09-06' });
  assert.deepEqual(Holidays.stretch('2027-02-09'), { start: '2027-02-06', end: '2027-02-10', days: 5, bridge: '' });
  assert.equal(Holidays.stretch('2027-04-21').days, 1);
  assert.equal(Holidays.stretch('2027-05-01').days, 2);
});
