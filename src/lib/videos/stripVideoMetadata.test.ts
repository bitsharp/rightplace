import { stripVideoMetadata } from './stripVideoMetadata';

// Builds an ISO-BMFF box: 32-bit size + 4-char type + payload.
function box(type: string, ...children: Uint8Array[]): Uint8Array {
  const payload = concat(...children);
  const out = new Uint8Array(8 + payload.length);
  new DataView(out.buffer).setUint32(0, out.length);
  out.set(
    [...type].map((char) => char.charCodeAt(0)),
    4,
  );
  out.set(payload, 8);
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

const text = (value: string) => new Uint8Array([...value].map((char) => char.charCodeAt(0)));
const types = (bytes: Uint8Array) => String.fromCharCode(...bytes);
// Android cameras write the position as a "©xyz" atom inside moov/udta; iOS in moov/meta (ISO 6709).
const GPS = '+45.4642+009.1900/';

describe('stripVideoMetadata', () => {
  it('nasconde la posizione di moov/udta (Android) e moov/meta (iOS) senza cambiare la lunghezza', () => {
    const file = concat(
      box('ftyp', text('isom')),
      box(
        'moov',
        box('mvhd', text('header')),
        box('udta', box('\u00A9xyz', text(GPS))),
        box('meta', text('com.apple.quicktime.location.ISO6709'), text(GPS)),
        box('trak', box('tkhd', text('track'))),
      ),
      box('mdat', text('frames')),
    );
    const { bytes, removed } = stripVideoMetadata(file);
    expect(bytes.length).toBe(file.length);
    expect(removed).toBe(2);
    expect(types(bytes)).not.toContain('udta');
    expect(types(bytes)).not.toContain('meta');
    expect(types(bytes)).not.toContain(GPS);
    expect(types(bytes)).toContain('mvhd');
    expect(types(bytes)).toContain('frames');
  });

  it('pulisce anche i metadati delle tracce e i box uuid (XMP) in cima al file', () => {
    const file = concat(
      box('ftyp', text('qt  ')),
      box('uuid', text('XMP'), text(GPS)),
      box('moov', box('trak', box('tkhd', text('t')), box('udta', text(GPS)))),
      box('mdat', text('frames')),
    );
    const { bytes, removed } = stripVideoMetadata(file);
    expect(removed).toBe(2);
    expect(types(bytes)).not.toContain(GPS);
    expect(types(bytes)).toContain('tkhd');
  });

  it('non tocca il file originale', () => {
    const file = concat(box('moov', box('udta', text(GPS))));
    const copy = file.slice();
    stripVideoMetadata(file);
    expect(file).toEqual(copy);
  });

  it('un file senza metadati resta identico', () => {
    const file = concat(
      box('ftyp', text('isom')),
      box('moov', box('mvhd')),
      box('mdat', text('x')),
    );
    const { bytes, removed } = stripVideoMetadata(file);
    expect(removed).toBe(0);
    expect(bytes).toEqual(file);
  });

  it('gestisce un box con dimensione a 64 bit (mdat grande) prima di moov', () => {
    const mdatPayload = text('frames');
    const mdat = new Uint8Array(16 + mdatPayload.length);
    const view = new DataView(mdat.buffer);
    view.setUint32(0, 1);
    mdat.set(text('mdat'), 4);
    view.setUint32(8, 0);
    view.setUint32(12, mdat.length);
    mdat.set(mdatPayload, 16);
    const file = concat(mdat, box('moov', box('udta', text(GPS))));
    const { bytes, removed } = stripVideoMetadata(file);
    expect(removed).toBe(1);
    expect(types(bytes)).not.toContain(GPS);
  });

  it('un file che non è un MP4/MOV valido viene rifiutato', () => {
    const broken = concat(box('moov', box('udta', text(GPS)))).slice(0, 12);
    expect(() => stripVideoMetadata(broken)).toThrow('INVALID_VIDEO');
  });
});
