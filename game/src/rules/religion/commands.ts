import type { BeliefId, CityId, ReligionId, UnitId } from '#rules/state/ids.ts';
import type { CommandOf } from '#rules/engine/commands.ts';

export interface ReligionCommandPayloads {
  SpreadReligion: { unit: UnitId; city: CityId };
  LaunchInquisition: { city: CityId };
  FoundPantheon: { belief: BeliefId };
  FoundReligion: {
    religion: ReligionId;
    name: string | null;
    holyCity: CityId;
    beliefs: BeliefId[];
  };
  EnhanceReligion: { beliefs: BeliefId[] };
}

export type ReligionCommand = CommandOf<ReligionCommandPayloads>;
