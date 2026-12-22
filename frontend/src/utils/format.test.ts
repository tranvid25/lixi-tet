import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInviteLink,
  buildInviteMessage,
  formatVnd,
  getRoomCodeFromUrl,
  isValidBirthDate,
  isValidVndContribution,
  normalizeRoomCode,
  slugifyFilename,
  splitMoneyRandomly,
} from './format.ts';

test('normalizeRoomCode strips invalid chars and uppercases up to 6 chars', () => {
  assert.equal(normalizeRoomCode('k7-mp2x99'), 'K7MP2X');
  assert.equal(normalizeRoomCode('ab12'), 'AB12');
});

test('getRoomCodeFromUrl reads valid 6-char room code', () => {
  assert.equal(getRoomCodeFromUrl('?room=k7mp2x'), 'K7MP2X');
  assert.equal(getRoomCodeFromUrl('?room=123'), null);
  assert.equal(getRoomCodeFromUrl(''), null);
});

test('buildInviteLink generates expected link format', () => {
  assert.equal(buildInviteLink('k7mp2x', 'https://tet.example.com/'), 'https://tet.example.com/?room=K7MP2X');
});

test('buildInviteMessage includes room name, uppercase code, and link', () => {
  const msg = buildInviteMessage('Nhà ngoại 2027', 'k7mp2x', 'https://tet.example.com/');
  assert.match(msg, /Nhà ngoại 2027/);
  assert.match(msg, /Mã phòng: K7MP2X/);
  assert.match(msg, /https:\/\/tet\.example\.com\/\?room=K7MP2X/);
});

test('isValidVndContribution validates integer multiples of 1000 within range', () => {
  assert.equal(isValidVndContribution(0), true);
  assert.equal(isValidVndContribution(50000), true);
  assert.equal(isValidVndContribution(100_000_000), true);
  assert.equal(isValidVndContribution(1500), false);
  assert.equal(isValidVndContribution(-1000), false);
  assert.equal(isValidVndContribution(100_001_000), false);
  assert.equal(isValidVndContribution(1000.5), false);
});

test('splitMoneyRandomly preserves exact total, multiples of 1000, and >= 1000 each', () => {
  for (let i = 0; i < 40; i++) {
    const bags = splitMoneyRandomly(500_000, 7);
    assert.equal(bags.length, 7);
    assert.equal(
      bags.reduce((a, b) => a + b, 0),
      500_000
    );
    for (const amt of bags) {
      assert.equal(amt >= 1000, true);
      assert.equal(amt % 1000, 0);
    }
  }
});

test('splitMoneyRandomly handles exact minimum and rejects too-small fund', () => {
  assert.deepEqual(splitMoneyRandomly(3000, 3), [1000, 1000, 1000]);
  assert.throws(() => splitMoneyRandomly(2000, 3));
  assert.throws(() => splitMoneyRandomly(5500, 3));
});

test('formatVnd outputs Vietnamese Dong currency string', () => {
  assert.match(formatVnd(250000), /250\.000\s*₫/);
});

test('slugifyFilename preserves Vietnamese letters without diacritics', () => {
  assert.equal(slugifyFilename('Nhà ngoại 2027'), 'nha-ngoai-2027');
  assert.equal(slugifyFilename('Đinh Mùi - Hội bạn Cấp 3!'), 'dinh-mui-hoi-ban-cap-3');
  assert.equal(slugifyFilename('!!!'), 'tet-2027');
});

test('isValidBirthDate validates real YYYY-MM-DD dates from 1900 up to today', () => {
  const refToday = new Date(2026, 11, 20); // 2026-12-20
  assert.equal(isValidBirthDate('1975-03-14', refToday), true);
  assert.equal(isValidBirthDate('2000-02-29', refToday), true);
  assert.equal(isValidBirthDate('2026-12-20', refToday), true);
  assert.equal(isValidBirthDate('2026-12-21', refToday), false);
  assert.equal(isValidBirthDate('1899-12-31', refToday), false);
  assert.equal(isValidBirthDate('2001-02-29', refToday), false);
  assert.equal(isValidBirthDate('14-03-1975', refToday), false);
});
