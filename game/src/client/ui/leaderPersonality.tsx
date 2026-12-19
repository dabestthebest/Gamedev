/** @jsxImportSource preact */
import type { Ruleset } from '#data/ruleset.ts';
import { personalityWords } from './empireContent.ts';

export function LeaderPersonality({ rules, leader }: { rules: Ruleset; leader: string }) {
  const words = personalityWords(rules, leader);
  return words.length ? (
    <ul class="leader-personality" aria-label="Leader personality">
      {words.map(({ trait, word }) => (
        <li key={trait}>
          {trait[0]!.toUpperCase() + trait.slice(1)}: {word}
        </li>
      ))}
    </ul>
  ) : null;
}
