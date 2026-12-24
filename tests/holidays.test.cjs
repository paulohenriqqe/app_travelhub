const { test } = require('node:test'), assert = require('node:assert/strict');
const Holidays = require('../assets/holidays.js');
test('the 2027 holidays match the calendar published by the city of São Paulo', () => {
  const { carnival, others } = Object.groupBy(Holidays.of(2027), item => item.name === 'Carnaval' ? 'carnival' : 'others');
  assert.deepEqual(others.map(item => item.date), ['2027-01-01', '2027-01-25', '2027-03-26', '2027-04-21', '2027-05-01', '2027-05-27', '2027-07-09', '2027-09-07', '2027-10-12', '2027-11-02', '2027-11-15', '2027-11-20', '2027-12-25']);
  assert.deepEqual(carnival.map(item => [item.date, item.end]), [['2027-02-08', '2027-02-10']]);
  assert.equal(Holidays.of(2026).find(item => item.name === 'Corpus Christi').date, '2026-06-04');
});
