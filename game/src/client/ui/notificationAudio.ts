import type { AudioEngine, SoundId } from '#client/audio/index.ts';
import type { GameEvent } from '#rules/api.ts';
import type { NotificationEntry } from './notificationEvents.ts';

export function notificationSound(
  entries: readonly NotificationEntry[],
  delivery: readonly GameEvent[],
  audio: Pick<AudioEngine, 'soundFor'>,
): SoundId | null {
  let toast = false;
  for (const entry of entries) {
    if (!entry.sound || entry.level === 'log') continue;
    const source = entry.once?.startsWith('check:')
      ? undefined
      : delivery.find(({ seq }) => seq === entry.seq);
    if (source && audio.soundFor(source)) continue;
    if (
      source?.type === 'CityRevolted' ||
      source?.type === 'FreeCityJoined' ||
      source?.type === 'CityRazed'
    ) {
      if (
        delivery.some(
          (event) =>
            (event.type === 'CityTransferred' || event.type === 'CityRemoved') &&
            event.city === source.city &&
            audio.soundFor(event),
        )
      )
        continue;
    }
    if (entry.level === 'popup') return 'ui.alert';
    toast = true;
  }
  return toast ? 'ui.notify' : null;
}
