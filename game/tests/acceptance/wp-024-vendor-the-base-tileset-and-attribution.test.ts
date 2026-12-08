import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { iconAuthors, verifySource } from '#tools/vendor-assets.ts';

test('WP-024-AC1 WP-024-AC4 ART-500 ART-520 ART-530: pinned base assets and contributor licences match the checkout', () => {
  const game = new URL('../../', import.meta.url);
  const sources = JSON.parse(readFileSync(new URL('art/sources.json', game), 'utf8')) as Parameters<
    typeof verifySource
  >[0][];
  const paths = sources.map(({ path }) => path);
  expect(paths).toEqual([...new Set(paths)].sort());
  const vendored = readdirSync(new URL('vendor/', game), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      relative(fileURLToPath(game), join(entry.parentPath, entry.name)).split(sep).join('/'),
    )
    .filter((path) => path !== 'vendor/game-icons/authors.json');
  expect([...vendored].sort()).toEqual(paths);
  expect(paths.filter((path) => path.endsWith('_N.png'))).toHaveLength(63);
  for (const source of sources)
    expect(verifySource(source, readFileSync(new URL(source.path, game)), false)).toBe(
      source.sha256,
    );

  const authors = JSON.parse(
    readFileSync(new URL('vendor/game-icons/authors.json', game), 'utf8'),
  ) as ReturnType<typeof iconAuthors>;
  expect(authors.folders.lorc).toEqual({ display: 'Lorc', licence: 'CC-BY-3.0' });
  expect(authors.folders.zeromancer).toEqual({ display: 'Zeromancer', licence: 'CC0-1.0' });
  expect(authors.folders.badges).toBeUndefined();
  expect(authors.folders.lucasms?.display).toBe('Lucas');
});

test('WP-024-AC5 WP-024-AC6 ART-510 ART-530: author generation is order independent and a bad pin is rejected', () => {
  const tree = [{ path: 'lorc/shield.svg' }, { path: 'lucasms/shield.svg' }];
  const license = '- Lucas\n- Lorc, https://example.com';
  expect(iconAuthors(tree, license)).toEqual(iconAuthors([...tree].reverse(), license));
  expect(iconAuthors(tree, license).names.shield).toEqual(['lorc', 'lucasms']);
  const source = { path: 'vendor/file', sha256: 'bad', url: 'https://example.com/file' };
  expect(() => verifySource(source, Buffer.from('file'), true)).toThrow(
    'ERROR vendor: vendor/file: sha256 mismatch',
  );
});
