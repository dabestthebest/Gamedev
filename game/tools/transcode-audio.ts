import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { verifySource } from './vendor-assets.ts';

export interface AudioManifest {
  sounds: { id: string; src: string; licence: string }[];
  music: { title: string; list: string }[];
}

export interface AudioSource {
  path: string;
  url: string;
  title: string;
  author: string;
  licence: string;
  licenceUrl: string;
  origin: string | null;
  originAuthor: string | null;
  modified: string | null;
  sha256: string;
}

type AudioClass = 'effect' | 'jingle' | 'music';
const root = new URL('../', import.meta.url);

export function audioJobs(manifest: AudioManifest) {
  const sounds = manifest.sounds.map(({ id, src }) => ({
    source: `vendor/${src}`,
    output: `sfx/${id.replaceAll('.', '_')}.mp3`,
    kind: (id === 'stinger.wonder'
      ? 'music'
      : id.startsWith('jingle.')
        ? 'jingle'
        : 'effect') as AudioClass,
  }));
  const soundSources = new Set(sounds.map(({ source }) => source));
  const tracks = manifest.music.flatMap(({ title }) => {
    const source = `vendor/music/${title}.mp3`;
    return soundSources.has(source)
      ? []
      : [
          {
            source,
            output: `music/${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.mp3`,
            kind: 'music' as const,
          },
        ];
  });
  return [...sounds, ...tracks];
}

function ffmpeg(input: Buffer, options: string[], format: string[] = []) {
  const { error, status, stdout, stderr } = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-nostdin',
      '-fflags',
      '+bitexact',
      ...format,
      '-i',
      'pipe:0',
      '-map',
      '0:a:0',
      ...options,
      'pipe:1',
    ],
    { input, maxBuffer: 32 * 1024 * 1024 },
  );
  if (error) throw error;
  if (status !== 0) throw new Error(stderr.toString().trim());
  return { stdout, stderr: stderr.toString() };
}

const trim = 'silenceremove=start_periods=1:start_threshold=-50dB:detection=peak:window=0';
const integratedTarget = -16;
const truePeakLimit = -1.5;
const loudness = `loudnorm=I=${integratedTarget}:TP=${truePeakLimit}:LRA=11`;

function measureLoudness(input: Buffer) {
  const { stderr } = ffmpeg(input, ['-af', `${loudness}:print_format=json`, '-f', 'null']);
  const report = stderr.match(/\{[^{}]+\}/s)?.[0];
  if (!report) throw new Error('Missing loudness measurements');
  return JSON.parse(report) as Record<string, string>;
}

export function encodeAudio(input: Buffer, kind: AudioClass) {
  const extra: string[] = [];
  if (kind === 'effect') {
    input = ffmpeg(input, [
      '-af',
      `aformat=sample_rates=44100:channel_layouts=mono,${trim},areverse,${trim}:start_silence=0.1,areverse`,
      '-f',
      'f32le',
    ]).stdout;
    let peak = 0;
    for (let i = 0; i < input.length; i += 4) peak = Math.max(peak, Math.abs(input.readFloatLE(i)));
    if (!peak) throw new Error('No audio remains after trimming');
    extra.push('-af', `volume=${10 ** (-3 / 20) / peak}`);
  } else if (kind === 'jingle') {
    extra.push('-af', `${loudness},aresample=44100`);
  } else {
    const { input_i, input_tp, input_lra, input_thresh, target_offset } = measureLoudness(input);
    extra.push(
      '-af',
      `${loudness}:measured_I=${input_i}:measured_TP=${input_tp}:measured_LRA=${input_lra}:measured_thresh=${input_thresh}:offset=${target_offset}:linear=true,aresample=44100`,
    );
  }
  const args = [
    '-map_metadata',
    '-1',
    '-fflags',
    '+bitexact',
    '-flags:a',
    '+bitexact',
    '-ac',
    kind === 'effect' ? '1' : '2',
    '-ar',
    '44100',
    '-c:a',
    'libmp3lame',
    '-b:a',
    kind === 'jingle' ? '112k' : '96k',
    '-id3v2_version',
    '0',
    '-f',
    'mp3',
  ];
  if (kind === 'effect')
    return ffmpeg(input, [...extra, ...args], ['-f', 'f32le', '-ar', '44100', '-ac', '1']).stdout;
  const encoded = ffmpeg(input, [...extra, ...args]).stdout;
  if (kind !== 'jingle') return encoded;
  const { input_i, input_tp } = measureLoudness(encoded);
  const gain = Math.min(integratedTarget - Number(input_i), truePeakLimit - Number(input_tp));
  if (!Number.isFinite(gain)) throw new Error('Invalid jingle loudness measurements');
  return gain === 0
    ? encoded
    : ffmpeg(input, ['-af', `${loudness},aresample=44100,volume=${gain}dB`, ...args]).stdout;
}

export async function transcodeAudio(base = root) {
  const manifest = JSON.parse(
    await readFile(new URL('art/manifest.json', base), 'utf8'),
  ) as AudioManifest;
  const sources = JSON.parse(
    await readFile(new URL('art/sources.json', base), 'utf8'),
  ) as AudioSource[];
  const pins = new Map(sources.map((source) => [source.path, source]));
  const jobs = audioJobs(manifest);
  const expected = new Set(jobs.map(({ output }) => output));
  if (expected.size !== jobs.length) throw new Error('Duplicate audio output');
  const assetDir = new URL('public/assets/', base);
  const output = new URL('audio/', assetDir);
  const stage = await mkdtemp(fileURLToPath(new URL('.audio-', assetDir)));
  try {
    await Promise.all(['sfx', 'music'].map((folder) => mkdir(`${stage}/${folder}`)));
    for (const job of jobs) {
      try {
        const pin = pins.get(job.source);
        if (!pin) throw new Error('Not listed in art/sources.json');
        const bytes = await readFile(new URL(job.source, base));
        verifySource(pin, bytes, false);
        await writeFile(`${stage}/${job.output}`, encodeAudio(bytes, job.kind));
      } catch (error) {
        throw new Error(`ERROR audio: ${job.source}: ${(error as Error).message}`, {
          cause: error,
        });
      }
    }
    await Promise.all(
      ['sfx/', 'music/'].map((folder) => mkdir(new URL(folder, output), { recursive: true })),
    );
    for (const job of jobs) await rename(`${stage}/${job.output}`, new URL(job.output, output));
    for (const folder of ['sfx/', 'music/']) {
      const directory = new URL(folder, output);
      for (const entry of await readdir(directory, { withFileTypes: true }))
        if (entry.isFile() && entry.name.endsWith('.mp3') && !expected.has(folder + entry.name))
          await rm(new URL(entry.name, directory));
    }
    return jobs.length;
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}

if (import.meta.main) console.log(`Encoded ${await transcodeAudio()} MP3 files.`);
