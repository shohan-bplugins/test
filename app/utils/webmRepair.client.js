/**
 * Give every top-level part of a WebM file a real size.
 *
 * Why this exists: recorders that write WebM while they record (Chrome's
 * MediaRecorder, screen recorders built on it, OBS…) don't know how big each
 * part will be, so they write an "unknown size" marker and never go back.
 * Browsers' own players shrug that off. The converter we use to make an MP4
 * (mediabunny) reads files strictly and refuses an unknown size anywhere but
 * a Cluster, so a typical screen recording fails with
 * "Undefined element size is used in a place where it is not supported".
 *
 * The fix is mechanical: walk the Segment's children, work out where each
 * unknown-size one really ends (at the next top-level element), and write
 * that size in. Sizes change length, which shifts every byte after them, so
 * the two index elements that store byte positions (SeekHead and Cues) would
 * point at the wrong place: they are dropped. Nothing needs them to convert
 * a file from start to end.
 *
 * Returns the repaired bytes, or null when the file needs nothing (or isn't
 * a WebM we can read — the caller then keeps the original).
 */

// Top-level (level 1) Segment children. Seeing one of these while walking an
// unknown-size element means that element has ended.
const SEEK_HEAD = 0x114d9b74;
const CUES = 0x1c53bb6b;
const LEVEL1 = new Set([
  SEEK_HEAD,
  0x1549a966, // Info
  0x1654ae6b, // Tracks
  0x1f43b675, // Cluster
  CUES,
  0x1941a469, // Attachments
  0x1043a770, // Chapters
  0x1254c367, // Tags
]);
const EBML = 0x1a45dfa3;
const SEGMENT = 0x18538067;

function readId(b, p) {
  const first = b[p];
  if (first === undefined || first === 0) return null;
  let len = 1;
  for (let mask = 0x80; !(first & mask); mask >>= 1) len += 1;
  if (len > 4 || p + len > b.length) return null;
  let id = 0;
  for (let i = 0; i < len; i += 1) id = id * 256 + b[p + i];
  return { id, len };
}

function readSize(b, p) {
  const first = b[p];
  if (first === undefined || first === 0) return null;
  let len = 1;
  let mask = 0x80;
  for (; !(first & mask); mask >>= 1) len += 1;
  if (len > 8 || p + len > b.length) return null;
  let value = first & (mask - 1);
  let allOnes = value === mask - 1;
  for (let i = 1; i < len; i += 1) {
    value = value * 256 + b[p + i];
    if (b[p + i] !== 0xff) allOnes = false;
  }
  return { value: allOnes ? null : value, len };
}

// An 8-byte size field (big enough for any file).
function sizeField(n) {
  const out = new Uint8Array(8);
  out[0] = 0x01;
  let v = n;
  for (let i = 7; i >= 1; i -= 1) {
    out[i] = v % 256;
    v = Math.floor(v / 256);
  }
  return out;
}

// Where an unknown-size element really ends: walk its children until one is
// a top-level element (or the data runs out).
function findEnd(b, p, end) {
  while (p < end) {
    const id = readId(b, p);
    if (!id || LEVEL1.has(id.id)) return p;
    const size = readSize(b, p + id.len);
    // A child with an unknown size of its own: give up rather than guess.
    if (!size || size.value === null) return -1;
    const next = p + id.len + size.len + size.value;
    if (next > end) return end; // last element cut short: keep what is there
    p = next;
  }
  return end;
}

export function repairWebm(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  // EBML header, then the Segment.
  const head = readId(b, 0);
  if (!head || head.id !== EBML) return null;
  const headSize = readSize(b, head.len);
  if (!headSize || headSize.value === null) return null;
  const segAt = head.len + headSize.len + headSize.value;
  const seg = readId(b, segAt);
  if (!seg || seg.id !== SEGMENT) return null;
  const segSize = readSize(b, segAt + seg.len);
  if (!segSize) return null;
  const dataStart = segAt + seg.len + segSize.len;
  const dataEnd =
    segSize.value === null
      ? b.length
      : Math.min(b.length, dataStart + segSize.value);

  // Collect the Segment's children, sizing the unknown ones.
  const parts = [];
  let changed = false;
  let p = dataStart;
  while (p < dataEnd) {
    const id = readId(b, p);
    if (!id) break;
    const size = readSize(b, p + id.len);
    if (!size) break;
    const bodyAt = p + id.len + size.len;
    let bodyEnd;
    if (size.value === null) {
      bodyEnd = findEnd(b, bodyAt, dataEnd);
      if (bodyEnd < 0) return null;
      changed = true;
    } else {
      bodyEnd = Math.min(dataEnd, bodyAt + size.value);
    }
    parts.push({ id: id.id, idAt: p, idLen: id.len, bodyAt, bodyEnd, sized: size.value !== null, sizeLen: size.len });
    p = bodyEnd;
  }
  if (!changed) return null;

  // Rebuild: EBML header as is, the Segment with a real size, its children
  // with real sizes, and without the byte-position indexes.
  const kept = parts.filter((x) => x.id !== SEEK_HEAD && x.id !== CUES);
  const chunks = [];
  let segBody = 0;
  for (const x of kept) {
    const idBytes = b.subarray(x.idAt, x.idAt + x.idLen);
    const body = b.subarray(x.bodyAt, x.bodyEnd);
    const sizeBytes = x.sized
      ? b.subarray(x.idAt + x.idLen, x.bodyAt)
      : sizeField(body.length);
    chunks.push(idBytes, sizeBytes, body);
    segBody += idBytes.length + sizeBytes.length + body.length;
  }
  const prefix = b.subarray(0, segAt + seg.len);
  const segField = sizeField(segBody);
  const out = new Uint8Array(prefix.length + segField.length + segBody);
  out.set(prefix, 0);
  out.set(segField, prefix.length);
  let at = prefix.length + segField.length;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}
