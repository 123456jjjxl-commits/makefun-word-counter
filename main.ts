// Fastest Top-10 Word Counter — main.ts (Node 22, standard library only).
//
// Reads /input/<id>.in, writes the 10 most frequent words to /output/<id>.out.
// A word is a maximal run of ASCII letters (a-z, A-Z); every other byte is a
// separator. Words compare case-insensitively and print in lower case.
// Output: up to 10 lines "word count", count descending, ties by word in
// byte order (ascending). Fewer than 10 distinct words: print all of them.
// No words: print nothing (an empty file is still written).
//
// Speed design:
// - One pass over the input Buffer. No regex, no split, no per-word string
//   allocation while counting: words are identified by (start, length) into
//   the buffer and counted in a custom open-addressing hash table keyed by a
//   case-insensitive FNV-1a hash, with byte-wise equality checks on probe.
//   Strings are materialised only for the final top-10 words at output time.
// - Top 10 is kept with a small challenger array (no full sort of up to
//   250,000 distinct words); the final 10 are sorted once.
// - No Date, no randomness, no network, no environment-dependent behaviour:
//   two runs on the same input write byte-identical output.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? "/input";
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The only file in /input is the case's <id>.in; the answer is <id>.out.
const names = readdirSync(INPUT_DIR);
let inName = "";
for (let i = 0; i < names.length; i++) {
  if (names[i].endsWith(".in")) {
    inName = names[i];
    break;
  }
}
const outName = inName.endsWith(".in")
  ? inName.slice(0, -3) + ".out"
  : "out.out";
const outPath = OUTPUT_DIR + "/" + outName;

const buf = readFileSync(INPUT_DIR + "/" + inName);
const n = buf.length;

// ---- Counting table: open addressing, parallel typed arrays. ----
// hash: int32 FNV-1a of the lower-cased word bytes.
// start: offset of the word's first occurrence in buf, -1 = empty slot.
// len: word length in bytes (a word is at most 1000 letters per the brief).
// count: occurrences.
let capacity = 1 << 19; // 524288 slots; grows if the load gets high.
let mask = capacity - 1;
let hashArr = new Int32Array(capacity);
let startArr = new Int32Array(capacity).fill(-1);
let lenArr = new Int32Array(capacity);
let countArr = new Uint32Array(capacity);
let used = 0;

function grow(): void {
  const oldHash = hashArr;
  const oldStart = startArr;
  const oldLen = lenArr;
  const oldCount = countArr;
  const oldCap = capacity;
  capacity <<= 1;
  mask = capacity - 1;
  hashArr = new Int32Array(capacity);
  startArr = new Int32Array(capacity).fill(-1);
  lenArr = new Int32Array(capacity);
  countArr = new Uint32Array(capacity);
  for (let i = 0; i < oldCap; i++) {
    if (oldStart[i] !== -1) {
      let idx = oldHash[i] & mask;
      while (startArr[idx] !== -1) idx = (idx + 1) & mask;
      hashArr[idx] = oldHash[i];
      startArr[idx] = oldStart[i];
      lenArr[idx] = oldLen[i];
      countArr[idx] = oldCount[i];
    }
  }
}

// Bytes of two words in buf, compared case-insensitively (all bytes here
// are ASCII letters, so `| 32` lower-cases them).
function sameWord(aStart: number, bStart: number, len: number): boolean {
  for (let j = 0; j < len; j++) {
    if ((buf[aStart + j] | 32) !== (buf[bStart + j] | 32)) return false;
  }
  return true;
}

function countWord(wordStart: number, wordLen: number, hash: number): void {
  if (used * 10 >= capacity * 7) grow();
  let idx = hash & mask;
  while (true) {
    const s = startArr[idx];
    if (s === -1) {
      hashArr[idx] = hash;
      startArr[idx] = wordStart;
      lenArr[idx] = wordLen;
      countArr[idx] = 1;
      used++;
      return;
    }
    if (hashArr[idx] === hash && lenArr[idx] === wordLen && sameWord(s, wordStart, wordLen)) {
      countArr[idx]++;
      return;
    }
    idx = (idx + 1) & mask;
  }
}

// ---- Single scan pass. ----
let wordStart = -1;
let wordHash = 0;
let wordLen = 0;
for (let i = 0; i < n; i++) {
  const c = buf[i];
  const isUpper = c >= 65 && c <= 90;
  const isLower = c >= 97 && c <= 122;
  if (isUpper || isLower) {
    const lower = c | 32;
    if (wordStart === -1) {
      wordStart = i;
      wordHash = 2166136261;
      wordLen = 0;
    }
    // FNV-1a: xor then multiply by the 32-bit prime.
    wordHash = Math.imul(wordHash ^ lower, 16777619);
    wordLen++;
  } else if (wordStart !== -1) {
    countWord(wordStart, wordLen, wordHash);
    wordStart = -1;
  }
}
if (wordStart !== -1) countWord(wordStart, wordLen, wordHash);

// ---- Top 10: challenger array, best first. ----
// Order: count descending, then word ascending (byte order, lower-cased).
// compareWord returns <0 if the word at (aStart,aLen) sorts before (bStart,bLen).
function compareWord(aStart: number, aLen: number, bStart: number, bLen: number): number {
  const m = aLen < bLen ? aLen : bLen;
  for (let j = 0; j < m; j++) {
    const d = (buf[aStart + j] | 32) - (buf[bStart + j] | 32);
    if (d !== 0) return d;
  }
  return aLen - bLen;
}

// True if table slot b should rank ahead of slot a: a higher count, or an
// equal count with the smaller word in byte order.
function ranksAhead(b: number, a: number): boolean {
  return (
    countArr[b] > countArr[a] ||
    (countArr[b] === countArr[a] &&
      compareWord(startArr[b], lenArr[b], startArr[a], lenArr[a]) < 0)
  );
}

// top holds slot indexes into the counting table, sorted best first.
const top: number[] = [];
for (let i = 0; i < capacity; i++) {
  if (startArr[i] === -1) continue;
  if (top.length < 10) {
    top.push(i);
    // Keep the small array sorted best first by insertion.
    for (let j = top.length - 1; j > 0; j--) {
      if (!ranksAhead(top[j], top[j - 1])) break;
      const tmp = top[j - 1];
      top[j - 1] = top[j];
      top[j] = tmp;
    }
  } else {
    const worst = top[9];
    if (!ranksAhead(i, worst)) continue;
    top[9] = i;
    for (let j = 9; j > 0; j--) {
      if (!ranksAhead(top[j], top[j - 1])) break;
      const tmp = top[j - 1];
      top[j - 1] = top[j];
      top[j] = tmp;
    }
  }
}

// ---- Output. ----
let out = "";
for (let k = 0; k < top.length; k++) {
  const idx = top[k];
  const word = buf.toString("latin1", startArr[idx], startArr[idx] + lenArr[idx]).toLowerCase();
  out += word + " " + countArr[idx] + "\n";
}
writeFileSync(outPath, out, "utf8");
