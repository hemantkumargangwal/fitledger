const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { escapeRegex } = require('../utils/search');
const { memberCodePrefix, highestCodeNumber } = require('../utils/memberCode');
const { startOfToday, statusSyncFilters } = require('../services/memberStatusService');
const { followUpDedupeKey } = require('../controllers/enquiryController');
const { retryableLogFilter } = require('../services/emailAutomationService');

test('T3: search text with regex characters is matched literally', () => {
  for (const input of ['+91', '(', 'a.b', '[x]', '*', '\\']) {
    const pattern = new RegExp(escapeRegex(input), 'i'); // must not throw
    assert.ok(pattern.test(`xx${input}yy`), input);
  }
  assert.equal(new RegExp(escapeRegex('a.b')).test('axb'), false);
  assert.equal(escapeRegex('x'.repeat(500)).length, 100);
  assert.equal(escapeRegex(['a', 'b']), 'a,b'); // array query params do not crash
});

test('T2: member codes continue after the highest existing number', () => {
  assert.equal(memberCodePrefix('brainstack Alpha'), 'bra');
  assert.equal(memberCodePrefix('!!'), 'fit');
  // alp3 was deleted, alp4 still exists: next code must not be alp4
  assert.equal(highestCodeNumber(['alp1', 'new', 'alp4', 'ALP2', 'alpx9'], 'alp'), 4);
  assert.equal(highestCodeNumber([], 'alp'), 0);
});

test('T4: members become expired the day after expiry, in IST', () => {
  // 1 Jan 2027, 00:30 IST is still 31 Dec 2026 in UTC
  const now = new Date('2026-12-31T19:00:00Z');
  assert.equal(startOfToday(now).toISOString(), '2027-01-01T00:00:00.000Z');
  const { toExpired, toActive } = statusSyncFilters('gym1', now);
  assert.equal(toExpired.gymId, 'gym1');
  assert.equal(toExpired.status, 'active');
  assert.equal(toExpired.expiryDate.$lt.toISOString(), '2027-01-01T00:00:00.000Z');
  assert.equal(toActive.expiryDate.$gte.toISOString(), '2027-01-01T00:00:00.000Z');
  assert.deepEqual(statusSyncFilters(undefined, now).toExpired.gymId, { $exists: true });
});

test('B3: enquiry follow-up can be sent again after a minute', () => {
  const t = Date.UTC(2027, 0, 1, 10, 0, 5);
  assert.equal(followUpDedupeKey('e1', t), followUpDedupeKey('e1', t + 30 * 1000));
  assert.notEqual(followUpDedupeKey('e1', t), followUpDedupeKey('e1', t + 60 * 1000));
});

test('B4: emails stuck in pending for 15+ minutes are retried', () => {
  const now = new Date('2027-01-01T10:00:00Z');
  const filter = retryableLogFilter(now);
  assert.deepEqual(filter.attempts, { $lt: 3 });
  assert.deepEqual(filter.$or[0], { status: 'failed' });
  assert.equal(filter.$or[1].status, 'pending');
  assert.equal(filter.$or[1].updatedAt.$lt.toISOString(), '2027-01-01T09:45:00.000Z');
});

test('T1: Vercel rewrites app routes to index.html so refresh does not 404', () => {
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'vercel.json'), 'utf8'));
  assert.ok(config.rewrites.some((rule) => rule.destination === '/index.html' && rule.source === '/(.*)'));
});
