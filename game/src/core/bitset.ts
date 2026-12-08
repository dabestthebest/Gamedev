function validateBit(bits: Uint8Array, index: number) {
  if (!Number.isSafeInteger(index) || index < 0 || index >= bits.length * 8) {
    throw new RangeError('Bit index out of range');
  }
}

export function createBitset(bitCount: number): Uint8Array {
  if (!Number.isSafeInteger(bitCount) || bitCount < 0) throw new RangeError('Invalid bit count');
  return new Uint8Array(Math.ceil(bitCount / 8));
}

export function hasBit(bits: Uint8Array, index: number): boolean {
  validateBit(bits, index);
  return (bits[Math.floor(index / 8)]! & (1 << (index % 8))) !== 0;
}

export function setBit(bits: Uint8Array, index: number, value = true): void {
  validateBit(bits, index);
  const byte = Math.floor(index / 8);
  const mask = 1 << (index % 8);
  bits[byte] = value ? bits[byte]! | mask : bits[byte]! & ~mask;
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function encodeBitset(bits: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bits.length; i += 3) {
    const a = bits[i]!;
    const b = bits[i + 1] ?? 0;
    const c = bits[i + 2] ?? 0;
    text +=
      BASE64[a >> 2]! +
      BASE64[((a & 3) << 4) | (b >> 4)]! +
      (i + 1 < bits.length ? BASE64[((b & 15) << 2) | (c >> 6)]! : '=') +
      (i + 2 < bits.length ? BASE64[c & 63]! : '=');
  }
  return text;
}

export function decodeBitset(text: string, bitCount: number): Uint8Array {
  const bytes = createBitset(bitCount);
  const expected = bytes.length;
  if (text.length !== Math.ceil(expected / 3) * 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) {
    throw new RangeError('Invalid bitset encoding');
  }
  for (let i = 0, j = 0; i < text.length; i += 4, j += 3) {
    const a = BASE64.indexOf(text[i]!);
    const b = BASE64.indexOf(text[i + 1]!);
    const c = BASE64.indexOf(text[i + 2]!);
    const d = BASE64.indexOf(text[i + 3]!);
    bytes[j] = (a << 2) | (b >> 4);
    if (j + 1 < expected) bytes[j + 1] = (b << 4) | (c >> 2);
    if (j + 2 < expected) bytes[j + 2] = (c << 6) | d;
  }
  if (
    encodeBitset(bytes) !== text ||
    (bitCount % 8 !== 0 && bytes[expected - 1]! >>> (bitCount % 8) !== 0)
  ) {
    throw new RangeError('Invalid bitset encoding');
  }
  return bytes;
}
