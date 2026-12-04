export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const CODE_LENGTH = 8;

export function generateCode(length = CODE_LENGTH, random: () => number = Math.random): string {
  if (length < 1) {
    throw new Error('Длина кода должна быть положительной');
  }

  let result = '';
  for (let index = 0; index < length; index += 1) {
    const position = Math.floor(random() * CODE_ALPHABET.length);
    result += CODE_ALPHABET[position];
  }
  return result;
}

export function isValidCode(value: string): boolean {
  if (value.length !== CODE_LENGTH) {
    return false;
  }
  return [...value].every((character) => CODE_ALPHABET.includes(character));
}
