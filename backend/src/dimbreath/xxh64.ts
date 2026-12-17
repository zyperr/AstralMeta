// xxHash64 con BigInt. El TextMap de Dimbreath usa esta función (semilla 0) para
// derivar la clave de los textos que no traen hash explícito.

const MASK = 0xffffffffffffffffn;
const PRIME1 = 0x9e3779b185ebca87n;
const PRIME2 = 0xc2b2ae3d27d4eb4fn;
const PRIME3 = 0x165667b19e3779f9n;
const PRIME4 = 0x85ebca77c2b2ae63n;
const PRIME5 = 0x27d4eb2f165667c5n;

function rotl(value: bigint, bits: bigint): bigint {
  return ((value << bits) | (value >> (64n - bits))) & MASK;
}

function readU64(bytes: Uint8Array, offset: number): bigint {
  let result = 0n;
  for (let i = 7; i >= 0; i--) {
    result = (result << 8n) | BigInt(bytes[offset + i]);
  }
  return result;
}

function readU32(bytes: Uint8Array, offset: number): bigint {
  return (
    BigInt(bytes[offset]) |
    (BigInt(bytes[offset + 1]) << 8n) |
    (BigInt(bytes[offset + 2]) << 16n) |
    (BigInt(bytes[offset + 3]) << 24n)
  );
}

function round(acc: bigint, input: bigint): bigint {
  acc = (acc + input * PRIME2) & MASK;
  acc = rotl(acc, 31n);
  return (acc * PRIME1) & MASK;
}

function mergeRound(acc: bigint, value: bigint): bigint {
  acc ^= round(0n, value);
  return (acc * PRIME1 + PRIME4) & MASK;
}

/** xxHash64 de un string (se codifica como UTF-8). */
export function xxh64(input: string, seed = 0n): bigint {
  const bytes = Buffer.from(input, 'utf8');
  const length = bytes.length;
  seed &= MASK;
  let offset = 0;
  let hash: bigint;

  if (length >= 32) {
    let v1 = (seed + PRIME1 + PRIME2) & MASK;
    let v2 = (seed + PRIME2) & MASK;
    let v3 = seed;
    let v4 = (seed - PRIME1) & MASK;
    const limit = length - 32;
    while (offset <= limit) {
      v1 = round(v1, readU64(bytes, offset));
      v2 = round(v2, readU64(bytes, offset + 8));
      v3 = round(v3, readU64(bytes, offset + 16));
      v4 = round(v4, readU64(bytes, offset + 24));
      offset += 32;
    }
    hash = (rotl(v1, 1n) + rotl(v2, 7n) + rotl(v3, 12n) + rotl(v4, 18n)) & MASK;
    hash = mergeRound(hash, v1);
    hash = mergeRound(hash, v2);
    hash = mergeRound(hash, v3);
    hash = mergeRound(hash, v4);
  } else {
    hash = (seed + PRIME5) & MASK;
  }

  hash = (hash + BigInt(length)) & MASK;

  while (offset + 8 <= length) {
    hash ^= round(0n, readU64(bytes, offset));
    hash = (rotl(hash, 27n) * PRIME1 + PRIME4) & MASK;
    offset += 8;
  }
  if (offset + 4 <= length) {
    hash ^= (readU32(bytes, offset) * PRIME1) & MASK;
    hash = (rotl(hash, 23n) * PRIME2 + PRIME3) & MASK;
    offset += 4;
  }
  while (offset < length) {
    hash ^= (BigInt(bytes[offset]) * PRIME5) & MASK;
    hash = (rotl(hash, 11n) * PRIME1) & MASK;
    offset += 1;
  }

  hash ^= hash >> 33n;
  hash = (hash * PRIME2) & MASK;
  hash ^= hash >> 29n;
  hash = (hash * PRIME3) & MASK;
  hash ^= hash >> 32n;
  return hash;
}

/** Clave del TextMap: xxHash64 (semilla 0) en decimal sin signo. */
export function xxh64Key(input: string): string {
  return xxh64(input).toString();
}
