import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from 'vitest';
import { checkLicences } from '#tools/licence-check.ts';
import { audioJobs, transcodeAudio } from '#tools/transcode-audio.ts';
import type { AudioManifest, AudioSource } from '#tools/transcode-audio.ts';

const root = new URL('../../', import.meta.url);
const output = new URL('public/assets/audio/', root);
const json = async (path: string) => JSON.parse(await readFile(new URL(path, root), 'utf8'));

test('WP-164-AC1 AC6 ART-930 ART-990: shipped MP3s match the catalogue, encoding and source pins', async () => {
  const manifest = (await json('art/manifest.json')) as AudioManifest;
  const sources = (await json('art/sources.json')) as AudioSource[];
  const pins = new Map(sources.map(({ path, ...source }) => [path, source]));
  const jobs = audioJobs(manifest);
  for (const { src, licence } of manifest.sounds) {
    const expected = licence.startsWith('CC0')
      ? 'CC0-1.0'
      : licence.split(' (')[0]!.replaceAll(' ', '-');
    expect(pins.get(`vendor/${src}`)?.licence, src).toBe(expected);
  }
  for (const { title } of manifest.music)
    expect(pins.get(`vendor/music/${title}.mp3`)?.licence, title).toBe('CC-BY-4.0');
  expect(jobs.filter(({ output }) => output.startsWith('music/'))).toHaveLength(30);
  expect(jobs).toContainEqual({
    source: 'vendor/music/Discovery Hit.mp3',
    output: 'sfx/stinger_wonder.mp3',
    kind: 'music',
  });
  const paths = await readdir(output, { recursive: true, withFileTypes: true });
  expect(
    paths
      .filter((entry) => entry.isFile())
      .map((entry) => `${entry.parentPath.endsWith('music') ? 'music' : 'sfx'}/${entry.name}`)
      .sort(),
  ).toEqual(jobs.map(({ output }) => output).sort());
  for (const job of jobs) {
    expect(pins.get(job.source)?.sha256, job.source).toMatch(/^[a-f0-9]{64}$/);
    const bytes = await readFile(new URL(job.output, output));
    const expectedBitrate = job.kind === 'jingle' ? 112 : 96;
    let offset = 0;
    while (offset + 4 <= bytes.length) {
      const header = bytes.readUInt32BE(offset);
      const bitrate = (header >>> 12) & 15;
      const mono = ((header >>> 6) & 3) === 3;
      if (
        header >>> 17 !== 0x7ffd ||
        ((header >>> 10) & 3) !== 0 ||
        bitrate !== (expectedBitrate === 96 ? 7 : 8) ||
        mono !== (job.kind === 'effect')
      )
        throw new Error(`${job.output}: unexpected MP3 frame header at offset ${offset}`);
      offset += Math.floor((144000 * expectedBitrate) / 44100) + ((header >>> 9) & 1);
    }
    expect(offset, job.output).toBeGreaterThan(0);
    expect(offset, job.output).toBe(bytes.length);
  }
  expect(await checkLicences()).toEqual([]);
});

test('WP-164-AC1 ART-660 ART-670: generated credits cover every shipped attributed audio source', async () => {
  const manifest = (await json('art/manifest.json')) as AudioManifest;
  const sources = (await json('art/sources.json')) as AudioSource[];
  const { sections } = (await json('src/generated/credits.json')) as {
    sections: { id: string; lines: { text: string; licence: string; licenceUrl: string }[] }[];
  };
  const markdown = await readFile(new URL('CREDITS.md', root), 'utf8');
  for (const [id, prefix] of [
    ['music', 'vendor/music/'],
    ['sounds', 'vendor/unciv-sounds/'],
  ] as const) {
    const paths = new Set(audioJobs(manifest).map(({ source }) => source));
    const attributed = sources.filter(
      ({ path, licence }) =>
        paths.has(path) && path.startsWith(prefix) && licence.startsWith('CC-BY-'),
    );
    const lines = sections.find((section) => section.id === id)!.lines;
    expect(lines.filter(({ licence }) => licence.startsWith('CC-BY-'))).toHaveLength(
      attributed.length,
    );
    for (const source of attributed) {
      const line = lines.find(({ text }) => text.startsWith(`"${source.title}"`));
      expect(line).toMatchObject({ licence: source.licence, licenceUrl: source.licenceUrl });
      expect(line!.text).toContain(source.originAuthor ?? source.author);
      expect(markdown).toContain(line!.text);
    }
  }
});

test('WP-164-AC5 ART-990: a corrupt original does not change shipped MP3s', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'wp164-'));
  try {
    const base = pathToFileURL(dir + '/');
    const src = 'vendor/music/Discovery Hit.mp3';
    const output = 'public/assets/audio/sfx/stinger_wonder.mp3';
    await Promise.all(
      ['art/', 'vendor/music/', 'public/assets/audio/sfx/'].map((path) =>
        mkdir(new URL(path, base), { recursive: true }),
      ),
    );
    await Promise.all([
      writeFile(
        new URL('art/manifest.json', base),
        JSON.stringify({
          sounds: [{ id: 'stinger.wonder', src: src.slice(7) }],
          music: [],
        }),
      ),
      writeFile(
        new URL('art/sources.json', base),
        JSON.stringify([{ path: src, sha256: '0'.repeat(64) }]),
      ),
      writeFile(new URL(src, base), 'not the pinned source'),
      writeFile(new URL(output, base), 'existing output'),
    ]);
    await expect(transcodeAudio(base)).rejects.toThrow('sha256 mismatch');
    expect(await readFile(new URL(output, base), 'utf8')).toBe('existing output');
    expect(await readdir(new URL('public/assets/', base))).toEqual(['audio']);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('WP-164-AC6 ART-930 ART-990: regenerating removes MP3s dropped from the catalogue', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'wp164-'));
  try {
    const base = pathToFileURL(dir + '/');
    const audio = new URL('public/assets/audio/', base);
    await Promise.all(
      ['art/', 'public/assets/audio/sfx/', 'public/assets/audio/music/'].map((path) =>
        mkdir(new URL(path, base), { recursive: true }),
      ),
    );
    await Promise.all([
      writeFile(new URL('art/manifest.json', base), JSON.stringify({ sounds: [], music: [] })),
      writeFile(new URL('art/sources.json', base), '[]'),
      writeFile(new URL('sfx/jingle_removed.mp3', audio), 'stale'),
      writeFile(new URL('music/renamed-track.mp3', audio), 'stale'),
      writeFile(new URL('music/README.txt', audio), 'keep'),
    ]);
    expect(await transcodeAudio(base)).toBe(0);
    expect(await readdir(new URL('sfx/', audio))).toEqual([]);
    expect(await readdir(new URL('music/', audio))).toEqual(['README.txt']);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
