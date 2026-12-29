// W-591: a day the business left out is 'Hours not listed', never 'Closed'. `node w591.test.mjs`
import assert from 'node:assert/strict'; import { hoursInfo } from './api/_placepage.js';
const D = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], TZ = 'Asia/Kuala_Lumpur', tue = Date.parse('2026-12-29T04:00:00Z'), mon = tue - 86400000;
const one = (word) => ({ periods: [{ open: { day: 1, hour: 9, minute: 0 }, close: { day: 1, hour: 17, minute: 0 } }], weekdayDescriptions: D.map((d, i) => d + ': ' + (i ? word : '9:00 AM – 5:00 PM')) });
const a = hoursInfo(one('Hours not listed'), TZ, tue); assert.deepEqual([a.open, a.chip, a.summary, a.week[1]], [null, '', 'Today: Hours not listed', 'Tuesday: Hours not listed']); assert.equal(hoursInfo(one('Hours not listed'), TZ, mon).open, true);
const c = hoursInfo(one('Closed'), TZ, tue); assert.deepEqual([c.open, c.chip, c.week[1]], [false, 'Closed now', 'Tuesday: Closed']); assert.equal(hoursInfo(null, TZ, tue), null);
console.log('all passed');
