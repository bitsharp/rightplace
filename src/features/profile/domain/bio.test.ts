import { BIO_MAX_LENGTH, BIO_MAX_LINES, bioProblem, normalizeBio } from './bio';

describe('normalizeBio', () => {
  it('toglie gli spazi ai bordi e normalizza gli a capo', () => {
    expect(normalizeBio('  ciao\r\nmondo  ')).toBe('ciao\nmondo');
  });

  it('un testo vuoto o di soli spazi diventa null (la descrizione si svuota)', () => {
    expect(normalizeBio('   \n ')).toBeNull();
  });
});

describe('bioProblem', () => {
  it('accetta 150 caratteri, emoji comprese', () => {
    expect(bioProblem('x'.repeat(BIO_MAX_LENGTH))).toBeNull();
    expect(bioProblem('Notte 🎉🎉')).toBeNull();
  });

  it('rifiuta più di 150 caratteri', () => {
    expect(bioProblem('x'.repeat(BIO_MAX_LENGTH + 1))).toBe('tooLong');
  });

  it('accetta 4 righe e rifiuta la quinta', () => {
    expect(bioProblem(Array(BIO_MAX_LINES).fill('a').join('\n'))).toBeNull();
    expect(
      bioProblem(
        Array(BIO_MAX_LINES + 1)
          .fill('a')
          .join('\n'),
      ),
    ).toBe('tooManyLines');
  });

  it('gli spazi ai bordi non contano come righe', () => {
    expect(bioProblem('\n\na\nb\nc\nd\n\n')).toBeNull();
  });
});
