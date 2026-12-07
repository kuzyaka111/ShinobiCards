import { describe, expect, it } from 'vitest';
import { ArchiveImportError, parseArchiveImport } from './schemas';

describe('parseArchiveImport', () => {
  it('parses a full technique export envelope', () => {
    const result = parseArchiveImport(
      JSON.stringify({
        schema_version: 1,
        type: 'technique',
        exported_at: '2026-12-06T10:00:00.000Z',
        data: {
          name: 'Огненный шар',
          rank: 'B',
          difficulty: 'normal',
          elements: ['Огонь'],
          skill_keys: ['ninjutsu'],
          levels: [
            {
              level: 1,
              xp_required: 100,
              ap_cost: 2,
              chakra_cost: 50,
              damage: 20,
            },
          ],
        },
      }),
      'trait',
    );

    expect(result.type).toBe('technique');
    expect(result.payload.schema_version).toBe(1);
    expect(result.payload.exported_at).toBe('2026-12-06T10:00:00.000Z');
    expect(result.payload.data).toMatchObject({
      name: 'Огненный шар',
      rank: 'B',
      levels: [{ level: 1, effects: {} }],
    });
  });

  it('accepts bare data and wraps it into an envelope', () => {
    const result = parseArchiveImport(
      JSON.stringify({ name: 'Тень', kind: 'advantage', effects: { stealth: 1 } }),
      'trait',
    );

    expect(result.type).toBe('trait');
    expect(result.payload.type).toBe('trait');
    expect(result.payload.data).toMatchObject({ name: 'Тень', cost: 0 });
  });

  it('applies character defaults', () => {
    const result = parseArchiveImport(JSON.stringify({ name: 'Саске' }), 'character');
    expect(result.payload.data).toMatchObject({
      name: 'Саске',
      ryo: 0,
    });
  });

  it('rejects unsupported schema versions', () => {
    expect(() =>
      parseArchiveImport(JSON.stringify({ schema_version: 2, type: 'trait', data: {} }), 'trait'),
    ).toThrow(ArchiveImportError);
  });

  it('rejects malformed JSON', () => {
    expect(() => parseArchiveImport('{oops', 'technique')).toThrow('корректным JSON');
  });

  it('rejects non-object payloads', () => {
    expect(() => parseArchiveImport('[]', 'technique')).toThrow(ArchiveImportError);
    expect(() => parseArchiveImport('"text"', 'technique')).toThrow(ArchiveImportError);
  });

  it('rejects empty names and unknown skills', () => {
    expect(() => parseArchiveImport(JSON.stringify({ name: '   ' }), 'character')).toThrow(
      ArchiveImportError,
    );
    expect(() =>
      parseArchiveImport(
        JSON.stringify({ name: 'Техника', skill_keys: ['unknown_skill'] }),
        'technique',
      ),
    ).toThrow(ArchiveImportError);
  });
});
