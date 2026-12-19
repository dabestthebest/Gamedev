import { describe, test } from 'vitest';
import {
  generateGolden,
  goldenCases,
  goldenDifference,
  goldenName,
  readGolden,
} from '#tools/golden.ts';

for (const options of goldenCases) {
  const name = goldenName(options);
  describe(name, () => {
    test('WP-161-AC1 WP-161-AC3 WP-161-AC4 ARCH-950 TEST-310 TEST-340: 100 spectator rounds match the shared baseline', async () => {
      const difference = goldenDifference(name, readGolden(name), await generateGolden(options));
      if (difference) throw new Error(difference);
    }, 1_200_000);
  });
}
