import { RpcError } from '@/lib/rpcError';

// Principle 3: phones write the place where a video was shot into the file (Android "©xyz" in moov/udta, iOS
// ISO 6709 in moov/meta, XMP in uuid boxes). Re-encoding is not possible on the phone without a native library, so
// the metadata boxes are renamed to "free" (a box every player skips): same length, so no offset in the file moves,
// and the frames are untouched. The values are overwritten with zeros too, so nothing is left to read.

const METADATA_TYPES = new Set(['udta', 'meta', 'uuid']);
// Only where metadata lives; mdat and the sample tables are never walked.
const CONTAINERS = new Set(['moov', 'trak']);
const HEADER = 8;

type Box = { type: string; start: number; end: number; headerSize: number };

function readType(bytes: Uint8Array, at: number): string {
  return String.fromCharCode(
    bytes[at] ?? 0,
    bytes[at + 1] ?? 0,
    bytes[at + 2] ?? 0,
    bytes[at + 3] ?? 0,
  );
}

function readBox(bytes: Uint8Array, view: DataView, start: number, limit: number): Box {
  if (start + HEADER > limit) throw new RpcError('INVALID_VIDEO');
  const size32 = view.getUint32(start);
  const type = readType(bytes, start + 4);
  if (size32 === 0) return { type, start, end: limit, headerSize: HEADER };
  if (size32 === 1) {
    if (start + 16 > limit) throw new RpcError('INVALID_VIDEO');
    const size = view.getUint32(start + 8) * 2 ** 32 + view.getUint32(start + 12);
    if (size < 16 || start + size > limit) throw new RpcError('INVALID_VIDEO');
    return { type, start, end: start + size, headerSize: 16 };
  }
  if (size32 < HEADER || start + size32 > limit) throw new RpcError('INVALID_VIDEO');
  return { type, start, end: start + size32, headerSize: HEADER };
}

const FREE = [0x66, 0x72, 0x65, 0x65];

function blank(bytes: Uint8Array, box: Box): void {
  bytes.set(FREE, box.start + 4);
  bytes.fill(0, box.start + box.headerSize, box.end);
}

function walk(bytes: Uint8Array, view: DataView, from: number, to: number): number {
  let removed = 0;
  for (let at = from; at < to;) {
    const box = readBox(bytes, view, at, to);
    if (METADATA_TYPES.has(box.type)) {
      blank(bytes, box);
      removed += 1;
    } else if (CONTAINERS.has(box.type)) {
      removed += walk(bytes, view, box.start + box.headerSize, box.end);
    }
    at = box.end;
  }
  return removed;
}

// Returns a cleaned copy; throws INVALID_VIDEO when the file is not an ISO-BMFF (MP4/MOV) structure.
export function stripVideoMetadata(original: Uint8Array): { bytes: Uint8Array; removed: number } {
  const bytes = original.slice();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const removed = walk(bytes, view, 0, bytes.length);
  return { bytes, removed };
}
