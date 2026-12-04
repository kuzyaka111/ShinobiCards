import { describe, expect, it } from 'vitest';
import { CODE_ALPHABET, CODE_LENGTH, generateCode, isValidCode } from './codes';

describe('generateCode', () => {
  it('returns a code of the requested length', () => {
    expect(generateCode()).toHaveLength(CODE_LENGTH);
    expect(generateCode(6)).toHaveLength(6);
  });

  it('uses only the safe alphabet', () => {
    const code = generateCode(64, () => 0.42);
    expect([...code].every((character) => CODE_ALPHABET.includes(character))).toBe(true);
    expect(code).not.toMatch(/[01IO]/);
  });

  it('is deterministic with an injected random source', () => {
    expect(generateCode(4, () => 0)).toBe('AAAA');
    expect(generateCode(4, () => 0.999999)).toBe('9999');
  });

  it('rejects a non-positive length', () => {
    expect(() => generateCode(0)).toThrow();
  });
});

describe('isValidCode', () => {
  it('accepts a generated code', () => {
    expect(isValidCode(generateCode())).toBe(true);
  });

  it('rejects wrong length and ambiguous characters', () => {
    expect(isValidCode('ABC')).toBe(false);
    expect(isValidCode('ABCDEFG0')).toBe(false);
    expect(isValidCode('ABCDEFGI')).toBe(false);
  });
});
