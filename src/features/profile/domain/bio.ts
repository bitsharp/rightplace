// Same bounds as the server (profiles.bio check, set_my_bio): the server is the judge, this only helps typing.
export const BIO_MAX_LENGTH = 150;
export const BIO_MAX_LINES = 4;

export type BioProblem = 'tooLong' | 'tooManyLines';

// What the server will store: trimmed, line breaks as LF, empty means "no description".
export function normalizeBio(text: string): string | null {
  const clean = text.replace(/\r\n/g, '\n').trim();
  return clean === '' ? null : clean;
}

export function bioProblem(text: string): BioProblem | null {
  const clean = normalizeBio(text) ?? '';
  if ([...clean].length > BIO_MAX_LENGTH) return 'tooLong';
  if (clean.split('\n').length > BIO_MAX_LINES) return 'tooManyLines';
  return null;
}
