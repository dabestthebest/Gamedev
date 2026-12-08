import { expect, test } from 'vitest';
import { createBitset, decodeBitset, encodeBitset, hasBit, setBit } from '#core/bitset.ts';

test('ARCH-270: roundtrip canonical base64 including a partial byte', () => {
  const bits = createBitset(10);
  setBit(bits, 0);
  setBit(bits, 8);
  setBit(bits, 9);
  setBit(bits, 8, false);
  expect(encodeBitset(bits)).toBe('AQI=');
  const decoded = decodeBitset('AQI=', 10);
  expect([hasBit(decoded, 0), hasBit(decoded, 8), hasBit(decoded, 9)]).toEqual([true, false, true]);
  expect(() => decodeBitset('AQQ=', 10)).toThrow(RangeError);
});
