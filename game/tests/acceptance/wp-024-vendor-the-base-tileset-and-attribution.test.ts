import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { ignoredAudioOriginal } from '#tools/licence-check.ts';
import { iconAuthors, verifySource } from '#tools/vendor-assets.ts';

test('WP-024-AC3 ART-510: restoring a missing pinned source works in a checkout path with spaces', () => {
  const root = mkdtempSync(join(tmpdir(), 'game art '));
  try {
    for (const dir of ['tools', 'art', 'vendor/game-icons'])
      mkdirSync(join(root, dir), { recursive: true });
    const script = join(root, 'tools/vendor-assets.ts');
    copyFileSync(new URL('../../tools/vendor-assets.ts', import.meta.url), script);
    writeFileSync(join(root, 'vendor/game-icons/authors.json'), '{}');
    const data = 'fixture contents';
    const path = 'vendor/tiles/test file.txt';
    const sha256 = createHash('sha256').update(data).digest('hex');
    const url = 'data:text/plain,' + encodeURIComponent(data);
    writeFileSync(join(root, 'art/sources.json'), JSON.stringify([{ path, url, sha256 }]));
    const run = spawnSync(process.execPath, [script], { encoding: 'utf8' });
    expect(run.status, run.stderr).toBe(0);
    expect(readFileSync(join(root, path), 'utf8')).toBe(data);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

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
  const present = new Set(vendored);
  const expected = sources.filter(({ path }) => present.has(path) || !ignoredAudioOriginal(path));
  expect([...vendored].sort()).toEqual(expected.map(({ path }) => path));
  expect(paths.filter((path) => path.endsWith('_N.png'))).toHaveLength(63);
  for (const source of expected)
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

test('WP-024-AC4 ART-540: the map frames resolve to pinned sources and the glyphs resolve to game-icons', () => {
  const game = new URL('../../', import.meta.url);
  const json = (path: string) => JSON.parse(readFileSync(new URL(path, game), 'utf8'));
  const manifest = json('art/manifest.json');
  const paths = new Set(json('art/sources.json').map(({ path }: { path: string }) => path));
  const catalogue = json('node_modules/@iconify-json/game-icons/icons.json');
  expect(manifest.layout).toEqual({
    sizeX: 184 / Math.sqrt(3),
    sizeY: 53.1157,
    originX: 0,
    originY: 0,
  });
  expect(manifest.crop).toEqual({ x: 160, y: 176, w: 192, h: 256 });
  expect(manifest.anchor).toEqual({ x: 95.5, y: 167 });
  const ids = new Set<string>();
  for (const { id, src, remap } of manifest.frames) {
    expect(ids.has(id)).toBe(false);
    ids.add(id);
    expect(paths.has(src)).toBe(true);
    expect(remap).toContain('roof');
    for (const key of remap) expect(manifest.remaps).toHaveProperty(key);
  }
  for (const glyph of Object.values<string>(manifest.glyphs))
    expect(
      Object.hasOwn(catalogue.icons, glyph) || Object.hasOwn(catalogue.aliases ?? {}, glyph),
    ).toBe(true);
  expect(manifest.glyphs['unit.scout']).toBe('walking-scout');
  expect(manifest.music).toHaveLength(31);
});

test('WP-024-AC3 ART-060 UI-940 scenario 45: state colours contrast with the panel', () => {
  const css = readFileSync(new URL('../../src/client/ui/theme.css', import.meta.url), 'utf8');
  const state = (token: string) =>
    [...css.matchAll(new RegExp(`--${token}: (#\\w{6});`, 'g'))].map((m) => m[1]!);
  const luminance = (hex: string) =>
    [0.2126, 0.7152, 0.0722].reduce((result, weight, i) => {
      const s = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
      return result + weight * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4);
    }, 0);
  const panel = luminance(state('panel')[0]!);
  const contrast = (color: string) => {
    const light = luminance(color);
    return (Math.max(light, panel) + 0.05) / (Math.min(light, panel) + 0.05);
  };
  const colours = ['positive', 'negative', 'warning', 'info', 'active', 'done', 'gold'].flatMap(
    state,
  );
  expect(state('info').map((hex) => hex.toLowerCase())).toEqual(['#56b4e9', '#cc79a7']);
  expect(colours).toHaveLength(8);
  for (const color of colours) expect(Number(contrast(color).toFixed(2))).toBeGreaterThanOrEqual(3);
  expect(contrast('#e03c31')).toBeLessThan(3);
});
