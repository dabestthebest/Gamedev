export function matchSeed(input: string) {
  const seed = input.trim();
  if (!seed) throw new Error('Enter a seed to start a new game.');
  return seed;
}
