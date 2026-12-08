import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expect, test } from 'vitest';
import { generate } from '#tools/gen.ts';
import { COMMAND_OWNERS, EVENT_TYPES, SLICE_KEYS } from '#rules/_generated/registry.ts';

async function withGame(
  run: (root: string, write: (file: string, source: string) => void) => Promise<void>,
) {
  const root = mkdtempSync(join(tmpdir(), 'gamedev-gen-'));
  function write(file: string, source: string) {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, source);
  }
  try {
    await run(root, write);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('WP-042-AC1 WP-042-AC2 WP-042-AC3 WP-042-AC5 WP-042-AC6 ARCH-180 ARCH-190 ARCH-430 ARCH-760: discovery emits stable registries and typed constants', async () => {
  expect(COMMAND_OWNERS.MoveUnit).toBe('movement');
  expect(EVENT_TYPES).toContain('GameEnded');
  expect(SLICE_KEYS).toContain('history');
  await withGame(async (root, write) => {
    write('data/rules/constants/tile.json', '{"START_MOVES":{"kind":"moves","value":2}}');
    await generate(root);
    const path = join(root, 'src/data/_generated/constants.ts');
    const original = readFileSync(path, 'utf8');
    expect(original).toContain('START_MOVES: Q4;');
    await generate(root);
    expect(readFileSync(path, 'utf8')).toBe(original);
    await expect(generate(root, true)).resolves.toBeUndefined();
  });
});

test('WP-042-AC4 ARCH-190 ARCH-430 ARCH-760: invalid constants, duplicate discriminants and missing handlers fail before writing', async () => {
  await withGame(async (root, write) => {
    const command =
      'export interface DemoCommandPayloads { MoveUnit: {} }\nexport type DemoCommand = never;';
    write('src/rules/movement/commands.ts', command);
    write('src/rules/units/commands.ts', command);
    await expect(generate(root)).rejects.toThrow('Duplicate commands discriminant: MoveUnit');
    rmSync(join(root, 'src/rules/units'), { recursive: true });
    write(
      'src/rules/movement/system.ts',
      "export default { id: 'movement', order: 60, commands: {} };",
    );
    await expect(generate(root)).rejects.toThrow('missing command handler MoveUnit');
    rmSync(join(root, 'src/rules/movement/system.ts'));
    write('data/rules/constants/tile.json', '{"START_MOVES":{"kind":"distance","value":2}}');
    await expect(generate(root)).rejects.toThrow('invalid constant START_MOVES');
    await expect(generate(root, true)).rejects.toThrow('invalid constant START_MOVES');
  });
});
