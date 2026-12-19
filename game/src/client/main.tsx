/// <reference types="vite/client" />
import { render } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { AnySchemaObject } from 'ajv';
import { buildRuleset } from '#data/ruleset.ts';
import { binding, cameraAction, keyName, lensBindings } from '#client/input/keymap.ts';
import { useGameAudio } from '#client/boot/audio.ts';
import type { Binding } from '#client/input/keymap.ts';
import { cursorDirection, cycleSelection } from '#client/input/mapKeys.ts';
import { tileNeighbour } from '#core/hex.ts';
import { useSettings } from '#client/state/settings.ts';
import { advisorWarnings } from '#client/state/advisor.ts';
import { AdvisorCards, useAdvisorCards } from '#client/ui/advisorCards.tsx';
import { idleUnits, lessonEvents, lessonState } from '#client/state/lessonTriggers.ts';
import { useLessons } from '#client/ui/lessons.tsx';
import { useOptions } from '#client/ui/options.tsx';
import {
  applyCommand,
  captureLoyaltyPreview,
  createContext,
  endGameSummary,
  freeCityJoinPreview,
  freeCityOffers,
  getBlockers,
  greatPeopleDashboard,
  promiseBreaks,
  rebuildVisibility,
  religionDashboard,
  reportUpgrades,
  validateCommand,
  victoryProgress,
} from '#rules/api.ts';
import type { Command, GameEvent, GameSetup } from '#rules/api.ts';
import { religiousPrice } from '#rules/cities/religiousPrice.ts';
import { dedicationForecast } from '#rules/eras/selectors.ts';
import { createController } from '#host/controller.ts';
import { createWorkerAIHost } from '#host/workerAIHost.ts';
import { AIOverlays, overlayMarks } from '#client/debug/AIOverlays.tsx';
import type { Layer } from '#client/debug/AIOverlays.tsx';
import { debugEnabled, installGameDebug } from '#client/debug/gameApi.ts';
import { requestLayout } from '#host/layoutWorker.ts';
import { createSave, writeSave } from '#host/persistence/save.ts';
import type { HallOfFameRecord } from '#host/persistence/hallOfFame.ts';
import { IdbSaveStore, MemorySaveStore } from '#host/persistence/store.ts';
import type { SaveRecordMeta } from '#host/persistence/store.ts';
import { Board } from '#client/render/board.tsx';
import {
  hexagon,
  hexWidth,
  rowPitch,
  tileAtCameraCentre,
  tileCenter,
} from '#client/render/geometry.ts';
import { loadMapAtlas } from '#client/render/mapAtlas.ts';
import type { MapAtlas } from '#client/render/mapAtlas.ts';
import { strings } from '#client/state/strings.ts';
import type { TileMark } from '#client/state/tileMark.ts';
import { MatchMenu } from '#client/ui/matchMenu.tsx';
import { EndGameScreen, VictoryBanner } from '#client/ui/victoryEnd.tsx';
import { VictoryProgressScreen } from '#client/ui/victoryProgress.tsx';
import { CityPanel, cityName, cityTabs } from '#client/ui/cityPanel.tsx';
import { CityStateActions } from '#client/ui/cityStateActions.tsx';
import { TradeRoutes } from '#client/ui/tradeRoutes.tsx';
import { Reports } from '#client/ui/reports.tsx';
import { ActionButton, refusal } from '#client/ui/actionButton.tsx';
import { CapturePrompt } from '#client/ui/capturePrompt.tsx';
import { ForceEnd, softBlockerLabels } from '#client/ui/forceEnd.tsx';
import { DedicationPicker } from '#client/ui/dedicationPicker.tsx';
import { EraDashboard, EraTransition, eraStatus } from '#client/ui/eraDashboard.tsx';
import { Diplomacy } from '#client/ui/diplomacy.tsx';
import { LeaderMessage } from '#client/ui/diplomacyPrompts.tsx';
import { leaderNotices } from '#client/ui/leaderNotices.ts';
import type { LeaderNotice } from '#client/ui/leaderNotices.ts';
import { diplomacyReason } from '#client/ui/dealEditor.tsx';
import type { DealRequest } from '#client/ui/dealEditor.tsx';
import { FreeCityPrompt } from '#client/ui/freeCityPrompt.tsx';
import { PantheonPicker } from '#client/ui/pantheonPicker.tsx';
import { ProposalPrompt } from '#client/ui/proposalPrompt.tsx';
import { PromiseWarning } from '#client/ui/promiseWarning.tsx';
import { ReligionPicker } from '#client/ui/religionPicker.tsx';
import { ReligionDashboard } from '#client/ui/religionDashboard.tsx';
import {
  NotificationLog,
  NotificationStack,
  TurnSummary,
  useNotifications,
} from '#client/ui/notificationCenter.tsx';
import { notificationEvents } from '#client/ui/notificationEvents.ts';
import { notificationSound } from '#client/ui/notificationAudio.ts';
import type { NotificationTarget } from '#client/ui/notificationEvents.ts';
import { MissionaryActions } from '#client/ui/missionaryActions.tsx';
import { GreatPersonActions } from '#client/ui/greatPersonActions.tsx';
import {
  districtTiles,
  placementDetails,
  purchaseTiles,
  queuePlacement,
  submitPlacement,
} from '#client/ui/cityMap.ts';
import type { CityMapMode } from '#client/ui/cityMap.ts';
import { CityMapControls, PlacementDialog } from '#client/ui/cityMapControls.tsx';
import { ContentDetails, ContentTooltip, useCivilopedia } from '#client/ui/contentTooltip.tsx';
import { Num } from '#client/ui/num.tsx';
import { ResearchTree } from '#client/ui/researchTree.tsx';
import { PolicyTrees } from '#client/ui/policyTrees.tsx';
import { unitAttacks } from '#client/ui/combatPreview.ts';
import type { UnitAttack } from '#client/ui/combatPreview.ts';
import { VillageReward } from '#client/ui/villageReward.tsx';
import { LensBar, lensMarks, useMapLenses } from '#client/ui/mapLenses.tsx';
import { MapReadout, renderMapMark } from '#client/ui/mapReadout.tsx';
import { empireName } from '#client/ui/empireContent.ts';
import {
  cityChoices,
  contentLabel,
  queueLabel,
  researchChoices,
} from '#client/ui/economyChoices.ts';

const seed = new URLSearchParams(location.search).get('seed')?.trim();
const setup: GameSetup = {
  seed: seed || '42',
  mapSize: 'mapsize.small',
  mapType: 'maptype.continents',
  difficulty: 'diff.prince',
  players: [
    { civType: 'civ.rome', human: true },
    { civType: 'civ.korea', human: false },
  ],
  cityStateCount: 0,
  barbarians: 'off',
  villages: true,
  victories: { domination: true, science: true, culture: true },
  religionLimit: 'standard',
  startQuality: 'balanced',
  flags: {},
};

function byFileName<T>(files: Record<string, T>, prefix: string) {
  return Object.fromEntries(
    Object.entries(files).map(([path, data]) => [path.slice(prefix.length), data]),
  );
}

const raw = byFileName(
  import.meta.glob('../../data/rules/**/*.json', { eager: true, import: 'default' }),
  '../../data/rules/',
);
const schemas = byFileName(
  import.meta.glob<AnySchemaObject>(
    [
      '../../data/schema/**/*.json',
      '!../../data/schema/common.schema.json',
      '!../../data/schema/manifest.schema.json',
    ],
    { eager: true, import: 'default' },
  ),
  '../../data/schema/',
);
const rules = buildRuleset(raw, schemas);
const displayContext = createContext(rules);
const replayGeometry = { hexagon, hexWidth, rowPitch, tileCenter };
function workerHost() {
  try {
    return createWorkerAIHost(rules, debugEnabled);
  } catch {
    return undefined;
  }
}
const root = document.getElementById('app');
if (!root) throw new Error('Missing app mount element');

type StructureStrike = Extract<Command, { type: 'CityStrike' | 'EncampmentStrike' }>;
type PolicyAdoption = Extract<Command, { type: 'AdoptPolicy' }>;
const unitOrders = {
  fortify: 'fortify',
  alert: 'alert',
  heal: 'heal',
  explore: 'explore',
  skip: 'skip',
  clearOrder: 'none',
} as const;
const hardBlockerOrder = ['captureChoice', 'villageReward', 'freeCityOffer', 'dedication'] as const;

function App() {
  const main = useRef<HTMLElement>(null);
  const { settings, update } = useSettings();
  const shortcut = (action: Binding) => binding(settings.keymap, action);
  const [atlas, setAtlas] = useState<MapAtlas | undefined>();
  useEffect(() => {
    void loadMapAtlas(import.meta.env.BASE_URL)
      .then(setAtlas)
      .catch(() => undefined);
  }, []);
  const [game, setGame] = useState(() =>
    createController(setup, rules, workerHost(), undefined, debugEnabled),
  );
  const [menuAudio, setMenuAudio] = useState(false);
  const {
    audio,
    svg: audioViewport,
    playInput,
  } = useGameAudio(root!, game, settings, displayContext, menuAudio);
  const [saveRecords, setSaveRecords] = useState<SaveRecordMeta[]>([]);
  const [persistent, setPersistent] = useState(true);
  const [saveUpgradeBlocked, setSaveUpgradeBlocked] = useState(false);
  const [saves] = useState(() =>
    IdbSaveStore.open(() => setSaveUpgradeBlocked(true)).catch(() => new MemorySaveStore()),
  );
  const [gameId, setGameId] = useState<string>(() => crypto.randomUUID());
  const [started, setStarted] = useState(() => performance.now());
  const [elapsed, setElapsed] = useState(0);
  const [endScreen, setEndScreen] = useState<'banner' | 'end'>();
  const [finished, setFinished] = useState<{
    state: typeof game.state;
    summary: ReturnType<typeof endGameSummary>;
  }>();
  const [hall, setHall] = useState<HallOfFameRecord[]>([]);
  const [menuRequest, setMenuRequest] = useState<{ action: 'menu' | 'load' | 'new' }>();
  useEffect(() => {
    void saves
      .then(async (store) => {
        setSaveUpgradeBlocked(false);
        setPersistent(store instanceof IdbSaveStore);
        await refreshSaves();
      })
      .catch(() => setPersistent(false));
  }, []);
  const [selected, setSelected] = useState<number | null>(null);
  function select(unit: number | null) {
    if (unit !== null && unit !== selected) playInput('ui.select');
    setSelected(unit);
  }
  const [hudHidden, hideHud] = useState(false);
  const [cursor, setCursor] = useState<number | null>(null);
  const cursorMove = useRef<{ unit: number; tile: number; revision: number } | undefined>(
    undefined,
  );
  const [cityId, setCityId] = useState<number | null>(null);
  const [encampment, setEncampment] = useState<number | null>(null);
  const [unitMode, setUnitMode] = useState<{ unit: number; kind: 'move' | 'attack' | 'pillage' }>();
  const [promotionUnit, setPromotionUnit] = useState<number>();
  const [mapMode, setMapMode] = useState<CityMapMode | null>(null);
  const [pinTile, setPinTile] = useState<number | null>(null);
  const [placement, setPlacement] = useState<ReturnType<typeof districtTiles>[number] | null>(null);
  function changeMapMode(mode: CityMapMode | null) {
    setMapMode(mode);
    setEncampment(null);
    setPinTile(null);
    setPlacement(null);
    setPendingAttack(null);
    inspectTile(null);
  }
  const [suggestions, suggest] = useState<ReturnType<typeof game.suggestLayout> | null>(null);
  const [layoutPending, setLayoutPending] = useState(false);
  const layoutRequest = useRef(0);
  function clearLayout() {
    layoutRequest.current++;
    setLayoutPending(false);
    suggest(null);
  }
  const [pendingAttack, setPendingAttack] = useState<UnitAttack | StructureStrike | null>(null);
  const [pendingPromise, setPendingPromise] = useState<{ command: Command; message: string }>();
  const [diplomacy, setDiplomacy] = useState<{ request?: DealRequest; leader?: number }>();
  const [diplomacyReply, setDiplomacyReply] = useState('');
  const [leaderMessages, setLeaderMessages] = useState<LeaderNotice[]>([]);
  const notifications = useNotifications(settings.notif, (notif) => update({ notif }));
  const options = useOptions(settings, update, notifications.change);
  const [cityStatesOpen, setCityStatesOpen] = useState(false);
  const [reportsOpen, setReportsOpen] = useState(false);
  const [reportsTab, setReportsTab] = useState<'Gold' | 'Resources'>();
  const [trade, setTrade] = useState<{ initialTrader?: number }>();
  const [tradePreview, setTradePreview] = useState<{
    path: readonly number[];
    relays: readonly number[];
  }>();
  const previewTradePath = (path: readonly number[], relays: readonly number[] = []) =>
    setTradePreview(path.length ? { path, relays } : undefined);
  const closeTrade = () => {
    setTrade(undefined);
    previewTradePath([]);
  };
  function showCity(id: number | null) {
    if (id !== cityId) {
      setEncampment(null);
      setMapMode(null);
      setPinTile(null);
      setPlacement(null);
      clearLayout();
      setPendingAttack((attack) => (attack && 'unit' in attack ? attack : null));
      setCityId(id);
    }
  }
  const [pendingPolicy, setPendingPolicy] = useState<{
    command: PolicyAdoption;
    name: string;
  } | null>(null);
  const policyDialog = useRef<HTMLDialogElement>(null);
  const [inspection, inspectTile] = useState<{
    tile: number;
    mark: Omit<TileMark, 'pin'>;
    fog: ReturnType<typeof game.fog>;
  } | null>(null);
  const inspectedTile = inspection?.tile ?? null;
  useEffect(() => {
    if (pendingPolicy && !policyDialog.current?.open) policyDialog.current?.showModal();
  }, [pendingPolicy]);
  const [notice, setNotice] = useState('Select a unit to start exploring.');
  const [revision, setRevision] = useState(0);
  const [loadRevision, setLoadRevision] = useState(0);
  const [thinking, setThinking] = useState(false);
  const [victoryOpen, setVictoryOpen] = useState(false);
  const [debugCiv, setDebugCiv] = useState<number>();
  const [debugLayer, setDebugLayer] = useState<Layer>('strategy');
  const { state, human } = game;
  const endAvailable = state.meta.phase === 'ended' || state.victory.continued;
  const canReturnToGame = state.victory.continued && state.meta.phase !== 'ended';
  const continueGame = { type: 'ContinueAfterVictory', civ: human } as const;
  const openEndScreen = useCallback(() => {
    hideHud(false);
    setEndScreen('end');
    void saves
      .then((store) => store.listHallOfFame())
      .then(setHall)
      .catch(() => setNotice('Hall of Fame could not be loaded.'));
  }, []);
  const debugBatches = debugEnabled ? game.debugInfo() : [];
  const debugInfo = debugBatches.find(({ civ }) => civ === debugCiv) ?? debugBatches[0];
  async function autoplay(rounds: number) {
    setThinking(true);
    try {
      await game.autoplay(rounds, (events, deliveries) =>
        handleBatch(events, true, true, deliveries),
      );
    } finally {
      setRevision((value) => value + 1);
      setThinking(false);
    }
  }
  useEffect(() => {
    if (debugEnabled) return installGameDebug(game, autoplay);
  }, [game, gameId, elapsed, started]);
  const unspentEnvoys = state.cityStates.influence[human]?.unspent ?? 0;
  const pediaOptions = {
    seen: settings.lessonsSeen,
    location(id: string) {
      const units = Object.values(state.units).filter(
        (unit) => unit.owner === human && unit.type === id,
      );
      if (units.length) return units.sort((a, b) => a.id - b.id)[0]!.tile;
      const districts = Object.values(state.districts.byTile)
        .filter((district) => district.complete && state.cities[district.city]?.owner === human)
        .filter(
          (district) =>
            district.type === id || district.buildings.some((building) => building.id === id),
        );
      if (districts.length) return districts.sort((a, b) => a.tile - b.tile)[0]!.tile;
      const wonder = state.wonders.built[id as keyof typeof state.wonders.built];
      if (wonder && state.cities[wonder.city]?.owner === human) return wonder.tile;
      const tile = state.map.tiles.findIndex(
        (tile) => tile.owner === human && tile.improvement === id,
      );
      return tile === -1 ? undefined : tile;
    },
    jump: (tile: number) => setEraJump({ tile }),
  };
  const civilopedia = useCivilopedia(rules, 'Close', pediaOptions);
  const own = Object.values(state.units).filter((unit) => unit.owner === human);
  const unit = own.find(({ id }) => id === selected);
  const lens = useMapLenses(unit?.type === 'unit.settler' ? unit : undefined, settings, update);
  const [districtFilter, selectDistrict] = useState('');
  const marks = lensMarks(
    state,
    displayContext,
    human,
    game.fog,
    lens.active,
    lens.toggles,
    districtFilter,
    unit,
    lens.colourBlind,
  );
  const legal = game.legal();
  const blockers = getBlockers(state, human, displayContext);
  const firstHardBlocker = hardBlockerOrder.find((kind) =>
    blockers.some((entry) => entry.hard && entry.kind === kind),
  );
  const [forceEndOpen, setForceEndOpen] = useState(false);
  const [blockerFocus, focusBlocker] = useState<{ kind: NonNullable<typeof firstHardBlocker> }>();
  useEffect(() => {
    if (!blockerFocus || !main.current) return;
    const root = main.current;
    const focus = () => {
      const target =
        blockerFocus.kind === 'captureChoice'
          ? '[data-capture-keep] button'
          : blockerFocus.kind === 'dedication'
            ? 'input:not(:disabled)'
            : 'button:not(:disabled)';
      const control = root.querySelector<HTMLElement>(
        `[data-ui-id="${blockerFocus.kind}"][open] ${target}`,
      );
      if (control) {
        control.focus();
        focusBlocker(undefined);
        return true;
      }
      return false;
    };
    if (focus()) return;
    const observer = new MutationObserver(() => {
      if (focus()) observer.disconnect();
    });
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['open'],
    });
    return () => observer.disconnect();
  }, [blockerFocus]);
  function endTurn(force: boolean, confirmed = false) {
    if (thinking || state.meta.phase !== 'player') return;
    if (force) {
      const hard = firstHardBlocker;
      if (hard) {
        hideHud(false);
        if (hard === 'captureChoice') minimizeCapture(undefined);
        else if (hard === 'villageReward') minimizeVillage(null);
        else if (hard === 'freeCityOffer') minimizeFreeCity(undefined);
        focusBlocker({ kind: hard });
        return;
      }
    }
    const action = { type: 'EndTurn', civ: human, force } as const;
    if (!validate(action).ok) return;
    if (force && !confirmed && settings.confirmForceEnd && blockers.some(({ hard }) => !hard)) {
      setForceEndOpen(true);
      return;
    }
    void run(action, 'New turn started.');
  }
  const dedication = state.eras.civs[human];
  const showDedication =
    !thinking &&
    state.meta.phase === 'player' &&
    state.meta.activeCiv === human &&
    firstHardBlocker === 'dedication' &&
    !!dedication?.dedicationChoice;
  const [eraOpen, setEraOpen] = useState(false);
  const [eraJump, setEraJump] = useState<{ tile: number }>();
  const eraView = { state, ctx: displayContext, civ: human };
  const villageOffer = state.world.villageOffers[human];
  const [minimizedCapture, minimizeCapture] = useState<string>();
  const capturedCity =
    !thinking && firstHardBlocker === 'captureChoice' && state.meta.activeCiv === human
      ? Object.values(state.cities).find(({ captureChoice }) => captureChoice?.captor === human)
      : undefined;
  const captureKey = capturedCity && `${gameId}:${capturedCity.id}:${capturedCity.acquired.turn}`;
  const [minimizedFreeCity, minimizeFreeCity] = useState<string>();
  const freeCityId = freeCityOffers(state, human)[0];
  const freeCity =
    !thinking &&
    firstHardBlocker === 'freeCityOffer' &&
    state.meta.activeCiv === human &&
    !capturedCity &&
    freeCityId !== undefined
      ? state.cities[freeCityId]
      : undefined;
  const freeCityKey = freeCity && `${gameId}:${freeCity.id}`;
  const freeCityDistricts = freeCity
    ? Object.values(state.districts.byTile).filter(
        ({ city, complete }) => city === freeCity.id && complete,
      )
    : [];
  const [minimizedProposal, minimizeProposal] = useState<string>();
  const leaderMessage =
    !thinking &&
    !showDedication &&
    !villageOffer &&
    !capturedCity &&
    !freeCity &&
    state.meta.activeCiv === human
      ? leaderMessages[0]
      : undefined;
  const proposal =
    !thinking &&
    !showDedication &&
    !villageOffer &&
    !capturedCity &&
    !freeCity &&
    !leaderMessage &&
    !diplomacy &&
    state.meta.activeCiv === human
      ? Object.values(state.diplomacy.proposals)
          .filter(({ to }) => to === human)
          .sort((a, b) => a.turn - b.turn || a.id - b.id)[0]
      : undefined;
  const proposalKey = proposal && `${gameId}:${proposal.id}`;
  const leaderName = (id: number) => {
    const civ = state.civs[id];
    return civ?.leader
      ? empireName(civ.leader)
      : civ?.civType
        ? empireName(civ.civType)
        : 'Unknown civilization';
  };
  const [pantheonOpen, setPantheonOpen] = useState<string>();
  const pantheonChoices = legal.filter((command) => command.type === 'FoundPantheon');
  const canChoosePantheon =
    !thinking && !showDedication && !villageOffer && pantheonChoices.length > 0;
  const [religionOpen, setReligionOpen] = useState<string>();
  const [religionDashboardOpen, setReligionDashboardOpen] = useState(false);
  const religionDashboardTrigger = useRef<HTMLButtonElement>(null);
  const foundingChoices = legal.filter((command) => command.type === 'FoundReligion');
  const religionChoices = foundingChoices.length
    ? foundingChoices
    : legal.filter((command) => command.type === 'EnhanceReligion');
  const canChooseReligion =
    !thinking && !showDedication && !villageOffer && religionChoices.length > 0;
  const [minimizedVillage, minimizeVillage] = useState<typeof villageOffer>(null);
  const villageChoices = legal.flatMap((command) => {
    if (command.type !== 'ChooseVillageReward') return [];
    const preview = game.villageOfferPreview(command.reward);
    return preview ? [{ command, preview }] : [];
  });
  const lastVillageReward = state.world.lastVillageReward[human];
  const attacks = unitAttacks(legal, selected);
  const strikes = legal.filter(
    (action): action is StructureStrike =>
      (action.type === 'CityStrike' && action.city === cityId) ||
      (action.type === 'EncampmentStrike' &&
        state.districts.byTile[action.district]?.city === cityId),
  );
  const targeting =
    pendingAttack &&
    [...attacks, ...strikes].find(
      (action) =>
        action.target === pendingAttack.target &&
        ((action.type === 'CityStrike' &&
          pendingAttack.type === 'CityStrike' &&
          action.city === pendingAttack.city) ||
          (action.type === 'EncampmentStrike' &&
            pendingAttack.type === 'EncampmentStrike' &&
            action.district === pendingAttack.district) ||
          ('unit' in action &&
            'unit' in pendingAttack &&
            action.type === pendingAttack.type &&
            action.unit === pendingAttack.unit)),
    );
  const preview = targeting && game.predict(targeting);
  const advisor = useAdvisorCards(game, gameId, state.meta.turn, loadRevision, settings);
  const advisorTurn = useRef<
    { game: typeof game; gameId: string; turn: number; loadRevision: number } | undefined
  >(undefined);
  useEffect(() => {
    if (thinking || state.meta.phase !== 'player' || state.meta.activeCiv !== human || endScreen)
      return;
    const previous = advisorTurn.current;
    const turnStart =
      previous?.game !== game ||
      previous.gameId !== gameId ||
      previous.turn !== state.meta.turn ||
      previous.loadRevision !== loadRevision;
    advisorTurn.current = { game, gameId, turn: state.meta.turn, loadRevision };
    if (settings.advisor !== 'Off') {
      rebuildVisibility(state, displayContext);
      advisor.deliver(advisorWarnings(state, displayContext, human, turnStart));
    }
  }, [
    game,
    gameId,
    revision,
    loadRevision,
    state.meta.turn,
    thinking,
    endScreen,
    settings.advisor,
  ]);
  const lessons = useLessons({
    root: main,
    game,
    turn: state.meta.turn,
    player: !thinking && state.meta.phase === 'player' && !endScreen,
    capturePending: !!capturedCity && minimizedCapture !== captureKey,
    enabled: settings.lessons,
    seen: settings.lessonsSeen,
    rules,
    markSeen: (id) => update({ lessonsSeen: [...settings.lessonsSeen, id] }),
    openPedia: civilopedia.open,
  });
  const idleStreak = useRef<
    { game: typeof game; turn: number; counts: Map<number, number> } | undefined
  >(undefined);
  useEffect(() => {
    if (!settings.lessons || state.meta.phase !== 'player' || thinking) return;
    lessons.enqueue(lessonState(state, human, displayContext, new Set(game.visibleTiles())));
    if (preview) lessons.enqueue(['combat']);
    const previous = idleStreak.current;
    if (previous?.game === game && previous.turn === state.meta.turn) return;
    const counts = new Map(
      idleUnits(state, human, displayContext).map((id) => [
        id,
        previous?.game === game && previous.turn + 1 === state.meta.turn
          ? (previous.counts.get(id) ?? 0) + 1
          : 1,
      ]),
    );
    idleStreak.current = { game, turn: state.meta.turn, counts };
    if ([...counts.values()].some((count) => count >= 3)) lessons.enqueue(['idleUnit']);
  }, [game, revision, state.meta.turn, thinking, Boolean(preview), settings.lessons]);
  const captureTarget =
    !preview && targeting?.type === 'MeleeAttack'
      ? Object.values(state.cities).find(({ tile, hp }) => tile === targeting.target && hp === 0)
      : undefined;
  const validate = (action: Command) => validateCommand(state, action, displayContext);
  const unavailable = thinking
    ? 'Wait for the other civilizations to finish their turns.'
    : undefined;
  const layoutCommands = (suggestions ?? []).map(({ kind, tile }): Command => ({
    type: 'SetPin',
    civ: human,
    kind,
    tile,
  }));
  function validateLayout() {
    const preview = structuredClone(state);
    for (const command of layoutCommands) {
      const result = applyCommand(preview, command, displayContext);
      if (!result.ok) return result;
    }
    return { ok: true } as const;
  }
  const moves = new Map(
    legal.flatMap((action) =>
      action.type === 'MoveUnit' && action.unit === selected
        ? [[action.path[0]!, action] as const]
        : [],
    ),
  );
  const pillages = legal.filter(
    (action): action is Extract<Command, { type: 'Pillage' }> =>
      action.type === 'Pillage' && action.unit === selected,
  );
  const upgrade = legal.find((action) => action.type === 'UpgradeUnit' && action.unit === selected);
  const promotions = legal.filter(
    (action): action is Extract<Command, { type: 'Promote' }> =>
      action.type === 'Promote' && action.unit === selected,
  );
  const disband = legal.find((action) => action.type === 'DisbandUnit' && action.unit === selected);
  const activeUnitMode =
    cityId === null && unitMode?.unit === selected ? unitMode?.kind : undefined;
  const pillageHere = pillages.find(({ tile }) => tile === unit?.tile);
  function startUnitMode(kind: NonNullable<typeof unitMode>['kind']) {
    if (!unit) return;
    showCity(null);
    changeMapMode(null);
    setUnitMode({ unit: unit.id, kind });
    main.current?.querySelector<SVGSVGElement>('.board-panel > svg')?.focus();
  }
  const mapUnitActions = unit
    ? ([
        { id: 'move', label: 'Move', enabled: moves.size > 0, action: () => startUnitMode('move') },
        {
          id: 'attack',
          label: 'Attack',
          enabled: attacks.length > 0,
          action: () => startUnitMode('attack'),
        },
        {
          id: 'pillage',
          label: 'Pillage',
          enabled: pillages.length > 0,
          action: () =>
            pillageHere ? void run(pillageHere, 'Tile pillaged.') : startUnitMode('pillage'),
        },
        {
          id: 'upgrade',
          label: 'Upgrade',
          enabled: !!upgrade,
          action: () => upgrade && void run(upgrade, 'Unit upgraded.'),
        },
        {
          id: 'promote',
          label: 'Promote',
          enabled: promotions.length > 0,
          action: () => setPromotionUnit(unit.id),
        },
        {
          id: 'disband',
          label: 'Disband',
          enabled: !!disband,
          action: () => {
            if (disband && window.confirm('Disband this unit?'))
              void run(disband, 'Unit disbanded.');
          },
        },
      ] as const)
    : [];
  const unitShortcuts = unit
    ? (Object.keys(unitOrders) as (keyof typeof unitOrders)[]).flatMap((action) => {
        const alternatives: readonly ('sleep' | 'automate')[] =
          action === 'fortify' ? ['sleep'] : action === 'explore' ? ['automate'] : [];
        for (const order of [unitOrders[action], ...alternatives]) {
          const command = { type: 'SetUnitOrder', civ: human, unit: unit.id, order } as const;
          if (validate(command).ok)
            return [{ action, command, title: order === 'none' ? 'Clear order' : order }];
        }
        return [];
      })
    : [];
  const cities = Object.values(state.cities).filter((city) => city.owner === human);
  const cityPosition = cities.findIndex(({ id }) => id === cityId);
  const city = cities[cityPosition];
  function openProduction(id: number) {
    const detail = main.current?.querySelector<HTMLDetailsElement>(
      `details[data-production-city="${id}"]`,
    );
    if (detail) {
      detail.open = true;
      detail.querySelector('summary')?.focus();
    }
  }
  const districtMode = mapMode?.kind === 'district' ? mapMode.id : undefined;
  const known = (tile: number) => game.fog(tile) !== 'unexplored';
  const purchases =
    city && mapMode?.kind === 'purchase'
      ? purchaseTiles(state, displayContext, city, known)
      : undefined;
  const visibleContext = () => ({
    ...displayContext,
    cache: {
      ...displayContext.cache,
      visible: new Map([[human, new Set(game.visibleTiles())]]),
    },
  });
  const placementContext = city && districtMode ? visibleContext() : displayContext;
  const placements =
    city && districtMode ? districtTiles(state, placementContext, city, districtMode, known) : [];
  const best = placements
    .filter((entry) => entry.line)
    .sort((a, b) => b.line!.total - a.line!.total || a.tile - b.tile)[0];
  for (const [tile, { price, validation, claimOnly }] of purchases ?? []) {
    const label = `◉ ${price / 10}${claimOnly ? ' · claim only' : ''}`;
    marks.set(tile, {
      label,
      title: validation.ok ? label : `${label} · ${refusal(validation)}`,
      tint: '#e0bd63',
      ...(!validation.ok && { pattern: 'hatch' }),
    });
  }
  for (const { tile, line, reason, buy } of placements) {
    const kind = String(rules.records[districtMode!]?.adjacencyYield ?? '');
    const icon =
      (
        { science: '⚗', culture: '♫', faith: '✦', gold: '◉', production: '⚒' } as Record<
          string,
          string
        >
      )[kind] ?? '';
    const label = reason
      ? '×'
      : buy
        ? `Buy ${buy.price / 10} gold${tile === best?.tile ? ' ★' : ''}`
        : `${line!.total / 10} ${icon}${tile === best?.tile ? ' ★' : ''}`.trim();
    const details =
      line && game.fog(tile) === 'visible'
        ? placementDetails(state, placementContext, city!, districtMode!, tile)
        : '';
    const rows = line?.parts
      .map(({ label, value }) => `${contentLabel(label)} ${value / 10}`)
      .join(' · ');
    marks.set(tile, {
      label,
      title: reason ?? [label, rows, details].filter(Boolean).join(' · '),
      tint: reason ? '#9d4545' : '#50b88d',
      ...(reason && { pattern: 'hatch' }),
    });
  }
  if (city || lens.active === 2)
    for (const [tile, kind] of Object.entries(state.districts.pins[human] ?? {})) {
      const at = Number(tile);
      if (game.fog(at) !== 'unexplored')
        marks.set(at, {
          ...marks.get(at),
          pin: { label: '●', title: `Pin: ${empireName(kind)}`, content: kind },
        });
    }
  for (const { tile, kind } of suggestions ?? [])
    marks.set(tile, {
      ...marks.get(tile),
      pin: { label: '◌', title: `Suggested pin: ${empireName(kind)}`, content: kind },
    });
  for (const tile of tradePreview?.path ?? [])
    marks.set(tile, {
      ...marks.get(tile),
      tint: '#71c9ac',
      pattern: 'dots',
      title: 'Trade route preview',
      tradeRelay: tradePreview?.relays.includes(tile) ?? false,
    });
  const inspectedPin = inspection && marks.get(inspection.tile)?.pin;
  const inspectedMark =
    inspection && game.fog(inspection.tile) === inspection.fog
      ? { ...inspection.mark, ...(inspectedPin && { pin: inspectedPin }) }
      : undefined;
  const readout = inspectedMark && inspectedTile !== null && (
    <MapReadout
      key={inspectedTile}
      tile={inspectedTile}
      mark={inspectedMark}
      rules={rules}
      focus={cursor === null}
      open={civilopedia.open}
    />
  );
  const mapAttacks = mapMode
    ? []
    : encampment === null
      ? city
        ? strikes
        : attacks
      : strikes.filter(
          (strike) => strike.type === 'EncampmentStrike' && strike.district === encampment,
        );
  function selectMapTile(tile: number) {
    const occupant = own.find((entry) => entry.tile === tile);
    select(occupant?.id ?? null);
    showCity(occupant ? null : (cities.find((entry) => entry.tile === tile)?.id ?? null));
  }
  function inspectCursor(tile: number) {
    setCursor(tile);
    cursorMove.current = undefined;
    setPendingAttack(null);
    const fog = game.fog(tile);
    const mark = { ...(fog === 'unexplored' ? undefined : marks.get(tile)) };
    delete mark.pin;
    inspectTile({ tile, mark, fog });
  }
  function closeCursor() {
    setCursor(null);
    cursorMove.current = undefined;
    setPendingAttack(null);
    inspectTile(null);
  }
  function toggleCursor() {
    if (cursor !== null) return closeCursor();
    const board = main.current?.querySelector<SVGSVGElement>('.board-panel > svg');
    if (!board) return;
    changeMapMode(null);
    setUnitMode(undefined);
    inspectCursor(
      city?.tile ??
        unit?.tile ??
        tileAtCameraCentre(board.viewBox.baseVal, state.map.width, state.map.height),
    );
    board.focus({ preventScroll: true });
  }
  async function place(entry: NonNullable<typeof placement>, skip: boolean) {
    setPlacement(null);
    if (skip) update({ confirmDistrictPlacement: false });
    if (await submitPlacement(entry, run)) changeMapMode(null);
  }
  useEffect(() => {
    if (cityId !== null && !city) showCity(null);
  }, [cityId, city]);
  function jumpToNotification(target: NotificationTarget) {
    notifications.setSummaryOpen(false);
    switch (target.screen) {
      case 'trade':
        setTrade({});
        break;
      case 'leader':
        setDiplomacy({ leader: target.id });
        break;
      case 'tile':
      case 'unit': {
        const unit = target.screen === 'unit' ? game.state.units[target.id] : undefined;
        const tile =
          unit && (unit.owner === human || game.fog(unit.tile) === 'visible')
            ? unit.tile
            : target.tile;
        if (!game.state.map.tiles[tile] || game.fog(tile) === 'unexplored') break;
        showCity(null);
        select(unit?.owner === human ? unit.id : null);
        if (cursor !== null) inspectCursor(tile);
        setEraJump({ tile });
        break;
      }
      case 'city': {
        const city = game.state.cities[target.id];
        if (!city || city.owner !== human) break;
        select(null);
        showCity(city.id);
        if (cursor !== null) inspectCursor(city.tile);
        setEraJump({ tile: city.tile });
        if (target.tab)
          requestAnimationFrame(() =>
            main.current
              ?.querySelector<HTMLButtonElement>(
                `nav [data-ui-id="city.${target.tab!.toLowerCase()}"]`,
              )
              ?.click(),
          );
        break;
      }
      case 'reports':
        setReportsTab(target.tab);
        setReportsOpen(true);
        break;
      case 'religion':
        setReligionDashboardOpen(true);
        break;
      case 'eras':
        setEraOpen(true);
        break;
      case 'cityStates':
        setCityStatesOpen(true);
        break;
      case 'victory':
        setVictoryOpen(true);
        break;
      case 'greatPeople': {
        const dashboard = main.current
          ?.querySelector('[data-ui-id="top.greatPeople"]')
          ?.closest('details');
        if (dashboard) dashboard.open = true;
        break;
      }
      case 'techTree':
        main.current?.querySelector<HTMLElement>('[data-ui-id="researchChip"]')?.click();
        break;
      case 'policies':
        main.current?.querySelector<HTMLElement>('[data-ui-id="cultureChip"]')?.click();
        break;
    }
  }
  const noticeKeys = useRef(new Set<string>());
  function handleBatch(
    events: GameEvent[],
    ok: boolean,
    saveRound: boolean,
    deliveries: readonly (readonly GameEvent[])[],
    endingProposals: readonly { id: number }[] = [],
  ) {
    const messages = leaderNotices(events, game.state, human, rules);
    if (messages.length) setLeaderMessages((queue) => [...queue, ...messages]);
    const entries = notificationEvents(
      events,
      game.state,
      human,
      cityName,
      notifications.currentPreferences(),
      displayContext,
      { standing: saveRound, expired: new Set(endingProposals.map(({ id }) => id)) },
    ).filter(({ once }) => {
      if (!once) return true;
      if (noticeKeys.current.has(once)) return false;
      noticeKeys.current.add(once);
      return true;
    });
    notifications.deliver(entries, game.state.meta.turn);
    const entriesBySeq = new Map<number, typeof entries>();
    for (const entry of entries) {
      const group = entriesBySeq.get(entry.seq);
      if (group) group.push(entry);
      else entriesBySeq.set(entry.seq, [entry]);
    }
    for (const delivery of deliveries) {
      audio.handleDelivery(delivery, saveRound);
      const sound = notificationSound(
        delivery.flatMap(({ seq }) => entriesBySeq.get(seq) ?? []),
        delivery,
        audio,
      );
      if (sound) audio.play(sound);
      for (const { seq } of delivery) entriesBySeq.delete(seq);
    }
    const checkSound = notificationSound([...entriesBySeq.values()].flat(), [], audio);
    if (checkSound) audio.play(checkSound);
    if (!ok) return;
    lessons.enqueue(lessonEvents(events, game.state, human, rules));
    if (saveRound && game.state.meta.phase === 'player') {
      const turn = events.findLast(({ type }) => type === 'TurnStarted');
      if (turn) notifications.summarize(entries.filter(({ seq }) => seq <= turn.seq));
    }
    const gameEnded = events.some(({ type }) => type === 'GameEnded');
    if (gameEnded || events.some(({ type }) => type === 'VictoryAchieved')) {
      const playSeconds = elapsed + Math.floor((performance.now() - started) / 1000);
      const finishedState = structuredClone(game.state);
      setFinished({
        state: finishedState,
        summary: endGameSummary(finishedState, displayContext, playSeconds),
      });
      setVictoryOpen(false);
      hideHud(false);
      setEndScreen('banner');
      setDiplomacy(undefined);
      setLeaderMessages([]);
      setCityStatesOpen(false);
      closeTrade();
      setEraOpen(false);
      setPendingPolicy(null);
      setPendingPromise(undefined);
      setPantheonOpen(undefined);
      setReligionOpen(undefined);
      setReligionDashboardOpen(false);
      main.current
        ?.querySelectorAll<HTMLDialogElement>('dialog[open]')
        .forEach((dialog) => dialog.close());
      notifications.setOpen(false);
      notifications.setSummaryOpen(false);
      main.current?.querySelector<HTMLDetailsElement>('.match-menu')?.removeAttribute('open');
    }
    if (gameEnded) {
      const keep = rules.constants.VIC?.HALL_OF_FAME_MAX;
      const record = game.hallOfFame({
        gameId,
        recordedAt: new Date().toISOString(),
        buildId: import.meta.env.VITE_BUILD_ID || 'local',
        playSeconds: elapsed + Math.floor((performance.now() - started) / 1000),
      });
      if (record && keep !== undefined)
        void saves
          .then((store) => store.writeHallOfFame(record, keep))
          .then(() => saves)
          .then((store) => store.listHallOfFame())
          .then(setHall)
          .catch(() => setNotice('Hall of Fame save failed.'));
    }
    if (
      (gameEnded || (saveRound && (game.state.meta.turn - 1) % settings.autosaveInterval === 0)) &&
      game.state.civs[human]?.isHuman
    )
      void save('auto').catch(() => setNotice('Autosave failed.'));
  }
  async function run(command: Command, message: string, confirmedPromise = false) {
    return (await dispatch(command, message, confirmedPromise))?.ok;
  }
  async function dispatch(command: Command, message: string, confirmedPromise = false) {
    if (thinking) return;
    if (!validate(command).ok) playInput('ui.error');
    else if (command.type === 'EndTurn') playInput('ui.end_turn');
    else if (command.type === 'RespondProposal' && command.accept) playInput('ui.confirm');
    else if (confirmedPromise) playInput('ui.confirm');
    if (
      !confirmedPromise &&
      (command.type === 'FoundCity' ||
        command.type === 'Propose' ||
        command.type === 'RespondProposal') &&
      validate(command).ok &&
      promiseBreaks(state, rules, command).length
    ) {
      setPendingPromise({ command, message });
      return;
    }
    if (command.type !== 'SetPin' || layoutPending) clearLayout();
    setPendingAttack(null);
    if (
      command.type === 'MoveUnit' ||
      command.type === 'MeleeAttack' ||
      command.type === 'RangedAttack' ||
      command.type === 'SetPin' ||
      command.type === 'PurchaseTile' ||
      command.type === 'CityStrike' ||
      command.type === 'EncampmentStrike' ||
      (command.type === 'SetQueue' && mapMode?.kind === 'district')
    )
      notifications.setSummaryOpen(false);
    if (command.type === 'EndTurn' || command.type === 'ContinueAfterVictory') setThinking(true);
    const endingProposals =
      command.type === 'EndTurn'
        ? Object.values(state.diplomacy.proposals).filter(({ to }) => to === human)
        : [];
    let result;
    try {
      result = await game.dispatchAsync(command, { includeDeliveries: true });
    } finally {
      setThinking(false);
    }
    if ('events' in result)
      handleBatch(
        result.events,
        result.ok,
        command.type === 'EndTurn' ||
          (command.type === 'ContinueAfterVictory' &&
            result.events.some(({ type }) => type === 'TurnStarted')),
        'deliveries' in result ? (result.deliveries ?? []) : [],
        endingProposals,
      );
    const automationNotices =
      command.type === 'EndTurn' && 'events' in result
        ? [
            ...new Set(
              result.events.flatMap((event) =>
                event.type === 'UnitOrderChanged' && event.order === 'sleep'
                  ? event.from === 'automate'
                    ? ['Builder has nothing to do.']
                    : event.from === 'explore'
                      ? ['Explorer has no frontier left.']
                      : []
                  : [],
              ),
            ),
          ]
        : [];
    const expiredProposals =
      'events' in result
        ? endingProposals.flatMap(({ id, from }) =>
            result.events.some(
              (event) =>
                event.type === 'ProposalAnswered' && event.proposal === id && !event.accepted,
            )
              ? [`Proposal from ${leaderName(from)} expired.`]
              : [],
          )
        : [];
    const reply =
      result.ok && command.type === 'Propose'
        ? result.events.find((event) => event.type === 'ProposalAnswered' && event.from === human)
        : undefined;
    if (reply?.type === 'ProposalAnswered') {
      message = `${leaderName(reply.to)}: ${reply.accepted ? 'Proposal accepted.' : reply.reason ? diplomacyReason(reply.reason) : 'Proposal rejected.'}`;
      setDiplomacyReply(message);
    }
    setNotice(
      [
        result.ok
          ? message
          : (command.type === 'SetQueue' && mapMode?.kind === 'district') ||
              result.reason.startsWith('ERR_TRADE_')
            ? refusal(result)
            : result.reason,
        ...automationNotices,
        ...expiredProposals,
      ].join(' '),
    );
    if (result.ok && command.type === 'FoundCity') select(null);
    if (result.ok && settings.autoCycleUnits && command.type !== 'EndTurn' && 'unit' in command) {
      const next = getBlockers(game.state, human, displayContext).find(
        (blocker) => 'unit' in blocker && blocker.unit !== command.unit,
      );
      if (next && 'unit' in next && next.unit !== undefined) select(next.unit);
    }
    if (result.ok || 'events' in result) setRevision((n) => n + 1);
    if (
      result.ok &&
      (command.type === 'EndTurn' || command.type === 'ContinueAfterVictory') &&
      game.errors.length
    )
      setNotice(game.errors.at(-1)!);
    return result;
  }
  async function refreshSaves() {
    const records = await (await saves).list();
    setSaveRecords(
      records.sort(
        (a, b) => b.meta.savedAt.localeCompare(a.meta.savedAt) || b.id.localeCompare(a.id),
      ),
    );
  }
  async function save(kind: 'auto' | 'quick' | 'named', name?: string, replace?: string) {
    const record = await createSave(
      game.state,
      {
        name: name ?? (kind === 'auto' ? 'Autosave' : 'Quicksave'),
        buildId: import.meta.env.VITE_BUILD_ID || 'local',
        gameId,
        playSeconds: elapsed + Math.floor((performance.now() - started) / 1000),
      },
      kind,
    );
    const store = await saves;
    await writeSave(store, record, settings.autosaveKeep);
    if (replace && replace !== record.id) await store.remove(replace);
    await refreshSaves();
    if (kind !== 'auto') setNotice(`Saved Turn ${record.meta.turn}.`);
  }

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      const key = keyName(event);
      const mapFocus =
        event.target === document.body ||
        (event.target instanceof Element && !!event.target.closest('.board-panel > svg'));
      const editing =
        event.target instanceof Element &&
        !!event.target.closest('input, textarea, select, [contenteditable]');
      if (
        key === 'Space' &&
        (cursor === null || !mapFocus) &&
        event.target instanceof Element &&
        event.target.closest('button, summary, a[href], [role="button"]') &&
        !(
          key === shortcut('skip') &&
          !unavailable &&
          event.target.closest('.roster button[aria-pressed="true"]') &&
          unitShortcuts.some(({ action }) => action === 'skip')
        )
      )
        return;
      if (key === shortcut('victory') && (!editing || key === 'F8')) {
        event.preventDefault();
        if (event.repeat) return;
        if (endScreen === 'banner') setEndScreen('end');
        setVictoryOpen((open) => !open);
        return;
      }
      if (!main.current) return;
      const dialog = main.current.querySelector('dialog[open]');
      if (dialog) {
        if (forceEndOpen && dialog.id === 'force-end-confirmation' && key === shortcut('back')) {
          event.preventDefault();
          if (!event.repeat) setForceEndOpen(false);
        } else if (
          key === shortcut('forceEnd') &&
          ['captureChoice', 'villageReward', 'freeCityOffer', 'dedication'].some(
            (id) => dialog.getAttribute('data-ui-id') === id,
          )
        ) {
          event.preventDefault();
          if (!event.repeat) endTurn(true);
        }
        return;
      }
      if (key === shortcut('civilopedia') && (!editing || key === 'F9')) {
        event.preventDefault();
        if (!event.repeat) civilopedia.open();
        return;
      }
      const menu = main.current.querySelector<HTMLDetailsElement>('.match-menu');
      if (victoryOpen || endScreen) {
        if (!editing && key === shortcut('back')) {
          if (victoryOpen) setVictoryOpen(false);
          else if (menu?.open) menu.open = false;
          else if (canReturnToGame) setEndScreen(undefined);
        }
        return;
      }
      if (!editing && !menu?.open) {
        if (key === shortcut('hideInterface')) {
          event.preventDefault();
          if (!event.repeat) {
            if (!hudHidden) closeCursor();
            hideHud(!hudHidden);
          }
          return;
        }
        if (hudHidden) {
          if (key === shortcut('forceEnd') && firstHardBlocker) {
            event.preventDefault();
            if (!event.repeat) endTurn(true);
          }
          return;
        }
        if (key === shortcut('cursor')) {
          event.preventDefault();
          if (!event.repeat) toggleCursor();
          return;
        }
        if (cursor !== null && key === shortcut('back')) {
          event.preventDefault();
          if (!event.repeat) {
            if (cursorMove.current) setNotice('Move cancelled.');
            closeCursor();
          }
          return;
        }
        const direction = cursorDirection(event);
        if (
          cursor !== null &&
          mapFocus &&
          (direction !== undefined || key === 'Enter' || key === 'Space')
        ) {
          event.preventDefault();
          if (direction !== undefined) {
            const tile = tileNeighbour(cursor, direction, state.map.width, state.map.height);
            if (tile !== null) inspectCursor(tile);
          } else if (!event.repeat) {
            if (key === 'Space' || !unit) {
              cursorMove.current = undefined;
              setPendingAttack(null);
              selectMapTile(cursor);
            } else if (!unavailable && targeting?.target === cursor && (preview || captureTarget)) {
              void run(
                targeting,
                captureTarget ? `${cityName(captureTarget)} captured.` : 'Attack resolved.',
              );
            } else if (!unavailable) {
              const attack =
                activeUnitMode !== 'move' &&
                activeUnitMode !== 'pillage' &&
                attacks.find(({ target }) => target === cursor);
              const move =
                activeUnitMode !== 'attack' && activeUnitMode !== 'pillage' && moves.get(cursor);
              if (activeUnitMode === 'pillage') {
                const pillage = pillages.find(({ tile }) => tile === cursor);
                if (pillage) {
                  setUnitMode(undefined);
                  void run(pillage, 'Tile pillaged.');
                }
              } else if (attack) {
                setUnitMode(undefined);
                setPendingAttack(attack);
              } else if (
                move &&
                cursorMove.current?.unit === unit.id &&
                cursorMove.current.tile === cursor &&
                cursorMove.current.revision === revision
              ) {
                cursorMove.current = undefined;
                setUnitMode(undefined);
                void run(move, `Unit moved to tile ${cursor}.`);
              } else if (move) {
                cursorMove.current = { unit: unit.id, tile: cursor, revision };
                setNotice(`Move to tile ${cursor}: press Enter again to confirm.`);
              } else if (!activeUnitMode) selectMapTile(cursor);
            }
          }
          return;
        }
        if (city && key && /^[1-6]$/.test(key)) {
          event.preventDefault();
          const tab = cityTabs[Number(key) - 1]!;
          main.current
            .querySelector<HTMLButtonElement>(`nav [data-ui-id="city.${tab.toLowerCase()}"]`)
            ?.click();
          return;
        }
        const nativeTab = key === 'Tab' || key === 'Shift+Tab';
        if (
          (key === shortcut('cycleSelection') || key === shortcut('reverseSelection')) &&
          (nativeTab
            ? event.target === document.body ||
              (event.target instanceof Element && event.target.matches('.board-panel > svg'))
            : mapFocus || (event.target instanceof Element && event.target.closest('.roster')))
        ) {
          const entries = [
            ...blockers.flatMap(({ kind, unit }) =>
              kind === 'unitsNeedOrders' && unit !== undefined ? [`u:${unit}`] : [],
            ),
            ...cities.map(({ id }) => `c:${id}`),
          ];
          const next = cycleSelection(
            entries,
            city ? `c:${city.id}` : unit ? `u:${unit.id}` : undefined,
            key === shortcut('cycleSelection') ? 1 : -1,
            !nativeTab,
          );
          if (!next) return;
          event.preventDefault();
          const id = Number(next.slice(2));
          setPendingAttack(null);
          select(next.startsWith('u:') ? id : null);
          showCity(next.startsWith('c:') ? id : null);
          main.current.querySelector<SVGSVGElement>('.board-panel > svg')?.focus();
          return;
        }
      }
      if (key !== shortcut('back') || editing) {
        if (!key || editing) return;
        if (
          key === shortcut('forceEnd') ||
          (key === shortcut('endTurn') &&
            (key !== 'Enter' ||
              !(
                event.target instanceof Element &&
                event.target.closest('button, summary, [tabindex]')
              )))
        ) {
          event.preventDefault();
          if (!event.repeat) endTurn(key === shortcut('forceEnd'));
        } else if (key === shortcut('diplomacy')) {
          event.preventDefault();
          setDiplomacy({});
        } else if (key === shortcut('cityStates') && !thinking) {
          event.preventDefault();
          setCityStatesOpen(true);
        } else if (key === shortcut('reports') && !thinking) {
          event.preventDefault();
          if (!event.repeat) setReportsOpen(true);
        } else if (key === shortcut('trade') && !thinking) {
          event.preventDefault();
          setTrade({});
        } else if (key === shortcut('eras') && !thinking && dedication) {
          event.preventDefault();
          setEraOpen(true);
        } else if (key === shortcut('quicksave') && !unavailable) {
          event.preventDefault();
          if (!event.repeat)
            main.current.querySelector<HTMLButtonElement>('[data-ui-id="quicksave"]')?.click();
        } else if (key === shortcut('quickload') && !unavailable) {
          event.preventDefault();
          const quickload = main.current.querySelector<HTMLButtonElement>(
            '[data-ui-id="quickload"]',
          );
          if (
            !event.repeat &&
            quickload &&
            !quickload.disabled &&
            window.confirm('Load the quicksave? Unsaved progress will be lost.')
          )
            quickload.click();
        } else if (key === shortcut('techTree') && !unavailable) {
          event.preventDefault();
          main.current.querySelector<HTMLButtonElement>('[data-ui-id="researchChip"]')?.click();
        } else if (key === shortcut('policies') && !unavailable) {
          event.preventDefault();
          main.current.querySelector<HTMLButtonElement>('[data-ui-id="cultureChip"]')?.click();
        } else if (key === shortcut('religion') && !thinking) {
          event.preventDefault();
          setReligionDashboardOpen(true);
        } else if (key === shortcut('greatPeople') && !thinking) {
          event.preventDefault();
          main.current.querySelector<HTMLElement>('[data-ui-id="top.greatPeople"]')?.click();
        } else if (key === shortcut('notificationLog')) {
          event.preventDefault();
          notifications.setOpen(true);
        } else if (key === shortcut('undoMove') && !unavailable) {
          event.preventDefault();
          if (game.undo()) {
            setPendingAttack(null);
            inspectTile(null);
            setRevision((value) => value + 1);
          }
        } else if (key === shortcut('nextUnit') || key === shortcut('previousUnit')) {
          event.preventDefault();
          const ids = getBlockers(state, human, displayContext).flatMap((blocker) =>
            blocker.kind === 'unitsNeedOrders' && blocker.unit !== undefined ? [blocker.unit] : [],
          );
          if (ids.length) {
            const direction = key === shortcut('nextUnit') ? 1 : -1;
            const index = selected === null ? -1 : ids.indexOf(selected);
            showCity(null);
            select(
              ids[
                index < 0
                  ? direction === 1
                    ? 0
                    : ids.length - 1
                  : (index + direction + ids.length) % ids.length
              ]!,
            );
          }
        } else if (key === shortcut('previousCity') || key === shortcut('nextCity')) {
          event.preventDefault();
          const direction = key === shortcut('nextCity') ? 1 : -1;
          const next = cycleSelection(cities, city, direction);
          if (next) {
            select(null);
            showCity(next.id);
          }
        } else if (key === shortcut('centreCapital') || key === shortcut('centreSelection')) {
          event.preventDefault();
          const capital = state.civs[human]?.capital;
          const tile =
            key === shortcut('centreCapital')
              ? capital == null
                ? undefined
                : state.cities[capital]?.tile
              : (city?.tile ?? unit?.tile);
          if (tile !== undefined) setEraJump({ tile });
        } else {
          const toggle = (['yields', 'resources', 'grid', 'strategicView'] as const).find(
            (action) => key === shortcut(action),
          );
          const lensIndex = lensBindings.findIndex((action) => key === shortcut(action));
          if (toggle || lensIndex >= 0) {
            event.preventDefault();
            if (toggle) lens.toggle(toggle === 'strategicView' ? 'strategic' : toggle);
            else lens.choose(lensIndex);
          } else if (unit && !unavailable) {
            const action =
              unitShortcuts.find((entry) => key === shortcut(entry.action))?.action ??
              mapUnitActions.find((entry) => key === shortcut(entry.id))?.id ??
              (key === shortcut('foundCity') ? 'foundCity' : undefined);
            if (action) {
              event.preventDefault();
              if (!event.repeat)
                main.current
                  .querySelector<HTMLButtonElement>(`button[data-ui-id="${action}"]`)
                  ?.click();
            }
          }
        }
        return;
      }
      if (notifications.summaryOpen) notifications.setSummaryOpen(false);
      else if (menu?.open) menu.open = false;
      else if (encampment !== null) setEncampment(null);
      else if (promotionUnit !== undefined) setPromotionUnit(undefined);
      else if (activeUnitMode) {
        setUnitMode(undefined);
        setPendingAttack(null);
      } else if (mapMode) changeMapMode(null);
      else if (
        inspectedTile !== null &&
        inspectedMark &&
        document.activeElement?.closest('svg[aria-label^="Hex map"], .map-readout')
      ) {
        const board = main.current.querySelector<SVGSVGElement>('svg[aria-label^="Hex map"]');
        if (document.activeElement.closest('.map-readout'))
          (
            board?.querySelector<SVGElement>(`[data-tile="${inspectedTile}"][tabindex]`) ?? board
          )?.focus();
        inspectTile(null);
      } else if (suggestions || layoutPending) clearLayout();
      else if (city) showCity(null);
      else if (pendingAttack) setPendingAttack(null);
      else if (lens.active) lens.choose(0);
      else if (selected !== null) select(null);
      else if (menu) menu.open = true;
    }
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown', keydown);
  });

  return (
    <main
      ref={main}
      data-revision={revision}
      class={[endScreen && 'victory-ended', hudHidden && 'hud-hidden'].filter(Boolean).join(' ')}
    >
      <header>
        <div>
          <p class="eyebrow">Strategy sandbox</p>
          <h1>Browser 4X</h1>
        </div>
        <button
          type="button"
          aria-label={`Civilopedia (${shortcut('civilopedia')})`}
          aria-keyshortcuts={shortcut('civilopedia')}
          onClick={() => civilopedia.open()}
        >
          ?
        </button>
        <button
          class="victory-toggle"
          data-ui-id="top.victory"
          type="button"
          aria-keyshortcuts={shortcut('victory')}
          aria-haspopup="dialog"
          aria-expanded={victoryOpen}
          aria-label={
            state.victory.warnings.length
              ? `Victory progress (${shortcut('victory')}), warning`
              : `Victory progress (${shortcut('victory')})`
          }
          onClick={() => setVictoryOpen(true)}
        >
          <svg
            class="victory-icon"
            aria-hidden="true"
            width="1em"
            height="1em"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M7 3h10v6a5 5 0 0 1-10 0V3ZM7 5H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 3v6m-4 1h8" />
          </svg>{' '}
          Victory ({shortcut('victory')})
          {state.victory.warnings.length > 0 && <span class="victory-dot" aria-hidden="true" />}
        </button>
        <div class="turn">
          <strong>
            Turn <Num value={state.meta.turn} />
          </strong>
          <span>Seed {state.meta.setup.seed}</span>
        </div>
      </header>
      {victoryOpen && (
        <VictoryProgressScreen
          state={state}
          ctx={displayContext}
          progress={victoryProgress(state, displayContext, 0)}
          close={() => setVictoryOpen(false)}
        />
      )}
      <button
        type="button"
        data-ui-id="diploRibbon"
        aria-keyshortcuts={shortcut('diplomacy')}
        onClick={() => setDiplomacy({})}
      >
        Diplomacy
      </button>
      <button
        type="button"
        data-ui-id="top.influence"
        disabled={thinking}
        onClick={() => setCityStatesOpen(true)}
      >
        City-states ({unspentEnvoys} {unspentEnvoys === 1 ? 'envoy' : 'envoys'})
      </button>
      <button type="button" data-ui-id="top.trade" disabled={thinking} onClick={() => setTrade({})}>
        Trade routes
      </button>
      <button
        type="button"
        data-ui-id="top.reports"
        aria-keyshortcuts={shortcut('reports')}
        aria-haspopup="dialog"
        disabled={thinking}
        onClick={() => setReportsOpen(true)}
      >
        Reports ({shortcut('reports')})
      </button>
      <button type="button" onClick={() => notifications.setOpen(true)}>
        Notification log ({shortcut('notificationLog')})
      </button>
      {dedication && (
        <button
          type="button"
          data-ui-id="top.eraScore"
          disabled={thinking}
          onClick={() => setEraOpen(true)}
        >
          Era dashboard · {eraStatus(eraView)}
        </button>
      )}
      <MatchMenu
        rules={rules}
        openLeader={civilopedia.open}
        openCivilopedia={() => civilopedia.open()}
        openOptions={options.open}
        seed={state.meta.setup.seed}
        mapType={state.meta.setup.mapType}
        civilization={state.meta.setup.players[0]!.civType}
        roster={(rules.order.civ ?? setup.players.map(({ civType }) => civType)).map((id) => ({
          id: id as GameSetup['players'][number]['civType'],
          name: empireName(id),
        }))}
        disabled={thinking}
        records={saveRecords}
        defaultName={`Turn ${state.meta.turn}`}
        persistent={persistent}
        request={menuRequest}
        onMenuOpen={setMenuAudio}
        endScreen={endAvailable ? openEndScreen : undefined}
        retire={
          !endAvailable && validate({ type: 'Retire', civ: human }).ok
            ? () => run({ type: 'Retire', civ: human }, 'Retired.')
            : undefined
        }
        start={(value, mapType, civilization) => {
          const rival = setup.players[1]!.civType;
          const next = createController(
            {
              ...setup,
              seed: value,
              mapType,
              players: [
                { civType: civilization, human: true },
                {
                  civType: civilization === rival || civilization === 'random' ? 'random' : rival,
                  human: false,
                },
              ],
            },
            rules,
            workerHost(),
            undefined,
            debugEnabled,
          );
          game.dispose();
          setGame(next);
          setEndScreen(undefined);
          setFinished(undefined);
          setVictoryOpen(false);
          setDiplomacy(undefined);
          setDiplomacyReply('');
          setLeaderMessages([]);
          notifications.reset();
          noticeKeys.current.clear();
          notifications.deliver(
            notificationEvents(
              [],
              next.state,
              next.human,
              cityName,
              notifications.currentPreferences(),
              displayContext,
              { checks: true },
            ),
            next.state.meta.turn,
          );
          setReportsOpen(false);
          setCityStatesOpen(false);
          closeTrade();
          setEraOpen(false);
          setEraJump(undefined);
          setPendingPromise(undefined);
          select(null);
          showCity(null);
          setPendingAttack(null);
          inspectTile(null);
          closeCursor();
          setUnitMode(undefined);
          setPromotionUnit(undefined);
          hideHud(false);
          setGameId(crypto.randomUUID());
          setStarted(performance.now());
          setElapsed(0);
          setNotice('New game started.');
        }}
        save={() => save('quick')}
        saveNamed={(name, replace) => save('named', name, replace)}
        remove={async (id) => {
          await (await saves).remove(id);
          await refreshSaves();
        }}
        load={async (id) => {
          const source = await (await saves).read(id);
          if (endAvailable) await save('auto');
          const record = await game.load(source);
          setLoadRevision((n) => n + 1);
          setEndScreen(game.state.meta.phase === 'ended' ? 'end' : undefined);
          setFinished(undefined);
          setVictoryOpen(false);
          if (game.state.meta.phase === 'ended') openEndScreen();
          setDiplomacy(undefined);
          setDiplomacyReply('');
          setLeaderMessages([]);
          const history = notificationEvents(
            game.state.log.entries,
            game.state,
            game.human,
            cityName,
            notifications.preferences,
            displayContext,
            { history: true },
          );
          const checks = notificationEvents(
            [],
            game.state,
            game.human,
            cityName,
            notifications.currentPreferences(),
            displayContext,
            { checks: true },
          );
          noticeKeys.current = new Set(
            [...history, ...checks].flatMap(({ once }) => (once ? [once] : [])),
          );
          notifications.reset(history, game.state.meta.turn);
          notifications.deliver(checks, game.state.meta.turn);
          setReportsOpen(false);
          setCityStatesOpen(false);
          closeTrade();
          setEraOpen(false);
          setEraJump(undefined);
          setPendingPromise(undefined);
          minimizeCapture(undefined);
          setGameId(record.gameId);
          setStarted(performance.now());
          setElapsed(record.playSeconds);
          select(null);
          showCity(null);
          setPendingAttack(null);
          closeCursor();
          setUnitMode(undefined);
          setPromotionUnit(undefined);
          setNotice(`Loaded Turn ${game.state.meta.turn}.`);
          setRevision((n) => n + 1);
        }}
      />
      <p role="status" class={saveUpgradeBlocked ? 'save-upgrade-status' : undefined}>
        {saveUpgradeBlocked && (
          <>
            {strings.SAVE_UPGRADE_BLOCKED}
            <br />
          </>
        )}
        {notice}
      </p>
      {endScreen === 'banner' && finished && (
        <VictoryBanner
          summary={finished.summary}
          dismiss={(reason) => {
            if (reason === 'player') playInput('ui.close');
            openEndScreen();
          }}
        />
      )}
      {endScreen === 'end' && !victoryOpen && (
        <EndGameScreen
          key={gameId}
          state={finished?.state ?? state}
          summary={finished?.summary ?? endGameSummary(state, displayContext, elapsed)}
          canContinue={!thinking && validate(continueGame).ok}
          keepPlaying={async () => {
            if (await run(continueGame, 'Continuing game.')) setEndScreen(undefined);
          }}
          returnToGame={canReturnToGame ? () => setEndScreen(undefined) : undefined}
          openMenu={(action) => setMenuRequest({ action })}
          records={hall}
          replayGeometry={replayGeometry}
        />
      )}
      <div class="layout">
        <section class="board-panel" aria-label="World map">
          <div class="map-key-controls" data-ui-id="mapControls">
            {!hudHidden && (
              <button
                type="button"
                aria-pressed={cursor !== null}
                aria-keyshortcuts={shortcut('cursor')}
                onClick={toggleCursor}
              >
                Tile cursor <kbd>{shortcut('cursor')}</kbd>
              </button>
            )}
            <button
              type="button"
              aria-label={hudHidden ? 'Show interface' : undefined}
              title={hudHidden ? `Show interface (${shortcut('hideInterface')})` : undefined}
              aria-keyshortcuts={shortcut('hideInterface')}
              onClick={() => {
                if (!hudHidden) closeCursor();
                hideHud(!hudHidden);
              }}
            >
              {hudHidden ? (
                '◉'
              ) : (
                <>
                  Hide interface <kbd>{shortcut('hideInterface')}</kbd>
                </>
              )}
            </button>
          </div>
          <div class="board-title">
            <h2>{contentLabel(state.meta.setup.mapType)}</h2>
            <span>
              <Num value={state.map.width} /> × <Num value={state.map.height} /> hexes
            </span>
          </div>
          <LensBar
            {...lens}
            marks={marks}
            districts={rules.order.dist ?? []}
            district={districtFilter}
            selectDistrict={selectDistrict}
          />
          {debugEnabled && (
            <AIOverlays
              batches={debugBatches}
              info={debugInfo}
              layer={debugLayer}
              selectCiv={setDebugCiv}
              selectLayer={setDebugLayer}
              autoplay={() => void autoplay(1).catch((error) => setNotice(String(error)))}
              busy={thinking}
              ended={state.meta.phase === 'ended'}
              civName={(id) => {
                const civ = state.civs[id]!;
                return civ.civType
                  ? empireName(civ.civType)
                  : civ.kind === 'freeCities'
                    ? 'Free Cities'
                    : civ.kind === 'barbarian'
                      ? 'Barbarians'
                      : `Seat ${id}`;
              }}
            />
          )}
          {cursor !== null && readout}
          <Board
            viewportRef={audioViewport}
            edgeScroll={settings.edgeScroll && !thinking}
            cameraAction={(event) =>
              cursor !== null && cursorDirection(event) !== undefined
                ? undefined
                : cameraAction(settings.keymap, event)
            }
            ownerEmblems={
              settings.ownerEmblems === 'On' ||
              (settings.ownerEmblems === 'Auto' && settings.colourBlind !== 'Off')
            }
            state={state}
            atlas={lens.toggles.strategic ? undefined : atlas}
            marks={debugInfo ? overlayMarks(marks, debugInfo, debugLayer) : marks}
            inspect={(tile) => {
              if (mapMode) return;
              const mark = tile === null ? undefined : marks.get(tile);
              if (tile === null || tile === inspectedTile || !mark) {
                inspectTile(null);
                return;
              }
              const details = { ...mark };
              delete details.pin;
              inspectTile({ tile, mark: details, fog: game.fog(tile) });
            }}
            renderMark={renderMapMark}
            grid={lens.toggles.grid}
            human={human}
            selected={city?.tile ?? unit?.tile ?? null}
            cursor={cursor}
            jump={eraJump}
            targets={
              new Set(
                activeUnitMode === 'pillage'
                  ? pillages.map(({ tile }) => tile)
                  : !mapMode && encampment === null && activeUnitMode !== 'attack'
                    ? moves.keys()
                    : [],
              )
            }
            modeTargets={
              mapMode
                ? (tile) =>
                    mapMode.kind === 'pin'
                      ? known(tile)
                      : !!purchases?.has(tile) || placements.some((entry) => entry.tile === tile)
                : undefined
            }
            attackTargets={
              new Set(
                !activeUnitMode || activeUnitMode === 'attack'
                  ? mapAttacks.map(({ target }) => target)
                  : [],
              )
            }
            fog={game.fog}
            contextAction={(tile) => {
              if (cursor !== null) {
                if (cursorMove.current) setNotice('Move cancelled.');
                closeCursor();
                setUnitMode(undefined);
                if (mapMode) changeMapMode(null);
                return;
              }
              if (activeUnitMode) {
                setUnitMode(undefined);
                setPendingAttack(null);
                return;
              }
              if (encampment !== null) {
                setEncampment(null);
                return;
              }
              if (mapMode) {
                if (mapMode.kind === 'pin' && state.districts.pins[human]?.[tile])
                  void run({ type: 'SetPin', civ: human, tile, kind: null }, 'Pin removed.');
                else changeMapMode(null);
                return;
              }
              if (pendingAttack) {
                setPendingAttack(null);
                return;
              }
              const attack = mapAttacks.find(({ target }) => target === tile);
              if (attack) {
                setPendingAttack(attack);
                return;
              }
              const move = moves.get(tile);
              if (move) void run(move, `Unit moved to tile ${tile}.`);
            }}
            choose={(tile, modifiers) => {
              if (activeUnitMode === 'pillage') {
                const command = pillages.find((entry) => entry.tile === tile);
                if (command) {
                  setUnitMode(undefined);
                  void run(command, 'Tile pillaged.');
                }
                return;
              }
              if (encampment !== null) {
                const strike = mapAttacks.find(({ target }) => target === tile);
                if (strike) {
                  setEncampment(null);
                  void run(strike, 'Encampment struck.');
                }
                return;
              }
              if (mapMode?.kind === 'district' && city) {
                const choice = placements.find((row) => row.tile === tile);
                if (!choice) return;
                const entry = queuePlacement(choice, state, placementContext, city, modifiers);
                if (entry.reason) {
                  setNotice(entry.reason);
                  return;
                }
                if (entry.buy || settings.confirmDistrictPlacement) setPlacement(entry);
                else void place(entry, false);
                return;
              }
              if (mapMode?.kind === 'purchase') {
                const entry = purchases?.get(tile);
                if (!entry) return;
                if (entry.validation.ok) void run(entry.command, 'Tile purchased.');
                else setNotice(refusal(entry.validation));
                return;
              }
              if (mapMode?.kind === 'pin') {
                if (known(tile)) setPinTile(tile);
                return;
              }
              if (!mapMode && city && suggestions?.some((suggestion) => suggestion.tile === tile))
                return;
              const attack =
                activeUnitMode !== 'move' && mapAttacks.find(({ target }) => target === tile);
              if (attack) {
                setUnitMode(undefined);
                setPendingAttack(attack);
                return;
              }
              if (mapMode) return;
              if (activeUnitMode === 'attack') return;
              setPendingAttack(null);
              const move = moves.get(tile);
              if (move) {
                setUnitMode(undefined);
                void run(move, `Unit moved to tile ${tile}.`);
              } else {
                showCity(cities.find((entry) => entry.tile === tile)?.id ?? null);
                select(own.find((entry) => entry.tile === tile)?.id ?? null);
              }
            }}
          />
          {city && (
            <CityMapControls
              mode={mapMode}
              setMode={changeMapMode}
              pinTile={pinTile}
              city={city}
              state={state}
              rules={rules}
              validate={validate}
              onPin={(command) => {
                setPinTile(null);
                void run(command, 'Pin set.');
              }}
            />
          )}
          {placement && (
            <PlacementDialog
              entry={placement}
              close={() => setPlacement(null)}
              confirm={(skip) => void place(placement, skip)}
            />
          )}
          <div class="legend">
            <span>Visible terrain</span>
            <span>Explored fog</span>
            <span>Unexplored</span>
          </div>
          {cursor === null && readout}
        </section>
        <aside aria-label="Turn controls">
          {mapUnitActions.map(({ id, label, enabled, action }) => (
            <button
              type="button"
              key={id}
              data-ui-id={id}
              disabled={!enabled || !!unavailable}
              aria-keyshortcuts={shortcut(id)}
              onClick={action}
            >
              {label} <kbd>{shortcut(id)}</kbd>
            </button>
          ))}
          {unit && promotionUnit === unit.id && (
            <section data-ui-id="promotion" aria-label="Promotion">
              {promotions.map((command) => (
                <ActionButton
                  key={command.promotion}
                  action={command}
                  validate={validate}
                  unavailable={unavailable}
                  dispatch={(action) => {
                    setPromotionUnit(undefined);
                    void run(action, 'Unit promoted.');
                  }}
                >
                  {contentLabel(command.promotion)}
                </ActionButton>
              ))}
              <button type="button" onClick={() => setPromotionUnit(undefined)}>
                Cancel promotion
              </button>
            </section>
          )}
          {!city && !endScreen && !thinking && (
            <AdvisorCards
              cards={advisor.cards}
              dismiss={advisor.dismiss}
              mute={(id) => update({ advisorMuted: [...settings.advisorMuted, id] })}
            />
          )}
          <h2>Units</h2>
          <div class="roster">
            {own.map((entry) => (
              <ContentTooltip
                key={entry.id}
                rules={rules}
                id={entry.type}
                trigger={(props) => (
                  <button
                    {...props}
                    type="button"
                    aria-pressed={entry.id === selected}
                    onClick={(event) => {
                      if (event.shiftKey) {
                        civilopedia.open(entry.type);
                        return;
                      }
                      showCity(null);
                      select(entry.id);
                      setPendingAttack(null);
                    }}
                  >
                    <strong>{empireName(entry.type)}</strong>
                    <span>
                      <Num value={entry.moves} unit="Q4" /> /{' '}
                      <Num value={entry.maxMoves} unit="Q4" /> MP
                    </span>
                  </button>
                )}
              />
            ))}
          </div>
          <ActionButton
            className="action"
            action={unit && { type: 'FoundCity', civ: human, unit: unit.id }}
            uiId="foundCity"
            hotkey={shortcut('foundCity').toUpperCase()}
            validate={validate}
            unavailable={unavailable}
            dispatch={(action) => void run(action, 'City founded.')}
          >
            Found City
          </ActionButton>
          {unitShortcuts.map(({ action, command, title }) => (
            <ActionButton
              key={action}
              uiId={action}
              className="action"
              hotkey={shortcut(action)}
              action={command}
              unavailable={unavailable}
              validate={validate}
              dispatch={(order) => void run(order, 'Unit order updated.')}
            >
              {title.charAt(0).toUpperCase() + title.slice(1)}
            </ActionButton>
          ))}
          {unit?.type === 'unit.trader' && (
            <button
              type="button"
              class="action"
              disabled={thinking}
              onClick={() =>
                setTrade(
                  Object.values(state.trade.routes).some(({ trader }) => trader === unit.id)
                    ? {}
                    : { initialTrader: unit.id },
                )
              }
            >
              Trade route
            </button>
          )}
          {unit && state.greatPeople.units[unit.id] && (
            <ActionButton
              className="action"
              action={{ type: 'ActivateGreatPerson', civ: human, unit: unit.id }}
              validate={validate}
              unavailable={unavailable}
              dispatch={(action) =>
                void run(
                  action,
                  `${empireName(state.greatPeople.units[unit.id]!.person)} used their ability.`,
                )
              }
            >
              {unit.type === 'unit.great_general' || unit.type === 'unit.great_admiral'
                ? 'Retire'
                : 'Activate'}
            </ActionButton>
          )}
          {unit?.type === 'unit.missionary' && (
            <MissionaryActions
              key={unit.id}
              unit={unit}
              state={state}
              rules={rules}
              targets={legal.flatMap((command) =>
                command.type === 'SpreadReligion' &&
                command.unit === unit.id &&
                game.fog(state.cities[command.city]!.tile) === 'visible'
                  ? [command]
                  : [],
              )}
              breaks={(command) => promiseBreaks(state, rules, command)}
              leaderName={leaderName}
              validate={validate}
              unavailable={unavailable}
              spread={(command) => void run(command, 'Religion spread.')}
            />
          )}
          {preview && targeting && (
            <section aria-label="Combat preview" data-ui-id="combatPreview">
              <h2>Combat preview</h2>
              <p>
                Attack <Num value={preview.strength.attacker.total} /> vs defence{' '}
                <Num value={preview.strength.defender.total} />
              </p>
              <p>
                Expected damage <Num value={preview.expected.defender.damage} />; retaliation{' '}
                <Num value={preview.expected.attacker.damage} />
              </p>
              {preview.expected.wallsDamage > 0 && (
                <p>
                  Expected wall damage: <Num value={preview.expected.wallsDamage} />
                </p>
              )}
              <p>
                Expected remaining HP: <Num value={preview.expected.attacker.hpAfter} /> vs{' '}
                <Num value={preview.expected.defender.hpAfter} />
              </p>
              <button type="button" onClick={() => setPendingAttack(null)}>
                Cancel attack
              </button>
              <ActionButton
                action={targeting}
                validate={validate}
                unavailable={unavailable}
                dispatch={(action) => void run(action, 'Attack resolved.')}
              >
                Confirm attack
              </ActionButton>
            </section>
          )}
          {captureTarget && targeting && (
            <section aria-label="Capture preview">
              <h2>Capture preview</h2>
              <p>{cityName(captureTarget)} has no hit points left.</p>
              <button type="button" onClick={() => setPendingAttack(null)}>
                Cancel capture
              </button>
              <ActionButton
                action={targeting}
                validate={validate}
                unavailable={unavailable}
                dispatch={(action) => void run(action, `${cityName(captureTarget)} captured.`)}
              >
                Confirm capture
              </ActionButton>
            </section>
          )}
          <h2>
            Cities{' '}
            <small>
              <Num value={cities.length} />
            </small>
          </h2>
          {cities.length ? (
            <ul>
              {cities.map((city) => (
                <li key={city.id}>
                  <button
                    type="button"
                    onClick={() => showCity(city.id)}
                    aria-pressed={city.id === cityId}
                  >
                    {cityName(city)}
                  </button>{' '}
                  · Pop. <Num value={city.population} />
                </li>
              ))}
            </ul>
          ) : (
            <p>No city founded yet.</p>
          )}
          {city && (
            <section aria-label="City layout suggestions">
              <button
                type="button"
                disabled={thinking || layoutPending}
                aria-busy={layoutPending}
                onClick={async () => {
                  const request = ++layoutRequest.current;
                  setLayoutPending(true);
                  try {
                    const layout = await requestLayout(state, rules, human, city.id);
                    if (request === layoutRequest.current) suggest(layout);
                  } catch {
                    if (request === layoutRequest.current) setNotice('Could not suggest a layout.');
                  } finally {
                    if (request === layoutRequest.current) setLayoutPending(false);
                  }
                }}
              >
                Suggest layout
              </button>
              {layoutPending && (
                <span class="layout-spinner" role="progressbar" aria-label="Planning layout" />
              )}
              {suggestions && (
                <>
                  <p>
                    {suggestions.length
                      ? suggestions.map(({ kind, tile }, index) => (
                          <span key={tile}>
                            {index > 0 && ', '}
                            <ContentTooltip rules={rules} id={kind} open={civilopedia.open} />
                            {' · tile '}
                            <Num value={tile} />
                          </span>
                        ))
                      : 'No layout suggestions.'}
                  </p>
                  <ActionButton
                    action={layoutCommands[0]}
                    validate={validateLayout}
                    unavailable={
                      unavailable ?? (!layoutCommands.length ? 'No layout suggestions.' : undefined)
                    }
                    dispatch={async () => {
                      if (!validateLayout().ok) return;
                      suggest(null);
                      for (const command of layoutCommands) await run(command, 'Layout pin set.');
                    }}
                  >
                    Accept all
                  </ActionButton>
                  <button type="button" onClick={() => suggest(null)}>
                    Dismiss
                  </button>
                </>
              )}
            </section>
          )}
          {city && (
            <CityPanel
              pediaOptions={pediaOptions}
              context={displayContext}
              key={city.id}
              city={city}
              state={state}
              yields={game.cityYields(city.id)}
              inquisitionPrice={religiousPrice(state, displayContext, city, 'inquisition')}
              disabled={thinking || !!city.captureChoice}
              position={cityPosition}
              count={cities.length}
              production={() => openProduction(city.id)}
              close={() => showCity(null)}
              step={(offset) =>
                showCity(cities[(cityPosition + cities.length + offset) % cities.length]!.id)
              }
              submit={(command, message) => void run(command, message)}
              validate={game.validate}
              startStrike={(tile) => {
                changeMapMode(null);
                setEncampment(tile);
              }}
              visible={(tile) => game.fog(tile) === 'visible'}
            />
          )}
          {strikes.map((strike) => (
            <button
              type="button"
              key={`${strike.type}:${strike.type === 'CityStrike' ? strike.city : strike.district}:${strike.target}`}
              disabled={thinking}
              onClick={() => setPendingAttack(strike)}
            >
              {strike.type === 'CityStrike' ? (
                'City strike'
              ) : (
                <>
                  Encampment <Num value={strike.district} /> strike
                </>
              )}{' '}
              on tile <Num value={strike.target} />
            </button>
          ))}
          {cities.map((city) => (
            <details key={city.id} data-production-city={city.id}>
              <summary data-ui-id="city.production">Production · {cityName(city)}</summary>
              <p>
                Queue:{' '}
                {city.queue.length
                  ? city.queue.map((item, index) => {
                      const id =
                        item.kind === 'repair'
                          ? (item.building ?? state.districts.byTile[item.tile]?.type)
                          : item.id;
                      return (
                        <span key={index}>
                          {index > 0 && ', '}
                          {item.kind === 'repair' && 'Repair '}
                          {id ? (
                            <ContentTooltip rules={rules} id={id} open={civilopedia.open} />
                          ) : (
                            'district'
                          )}
                          {'tile' in item && (
                            <>
                              {' '}
                              (tile <Num value={item.tile} />)
                            </>
                          )}
                        </span>
                      );
                    })
                  : 'Empty'}
              </p>
              {cityChoices(legal, city.id).map((command) => {
                const item = command.type === 'SetQueue' ? command.items[0]! : command.item;
                const verb = command.type === 'SetQueue' ? 'Produce' : 'Buy';
                const currency = command.type === 'PurchaseItem' ? command.currency : null;
                const label = queueLabel(item);
                const id =
                  item.kind === 'repair'
                    ? (item.building ?? state.districts.byTile[item.tile]?.type)
                    : item.id;
                if (item.kind === 'district') return null;
                const movedSite =
                  item.kind === 'wonder'
                    ? Object.entries(state.wonders.sites).find(
                        ([tile, site]) =>
                          Number(tile) !== item.tile &&
                          site.wonder === item.id &&
                          state.cities[site.city]?.owner === city.owner,
                      )?.[1]
                    : undefined;
                const keepsSite = (entry: (typeof city.queue)[number]) =>
                  !movedSite ||
                  entry.kind !== 'wonder' ||
                  item.kind !== 'wonder' ||
                  entry.id !== item.id;
                const replace =
                  command.type === 'SetQueue'
                    ? { ...command, items: [item, ...city.queue.slice(1).filter(keepsSite)] }
                    : command;
                return (
                  <ActionButton
                    key={`${verb}-${label}-${currency}`}
                    action={replace}
                    {...(command.type === 'SetQueue'
                      ? {
                          shiftAction: {
                            ...command,
                            items: [...city.queue.filter(keepsSite), item],
                          },
                          onRefusal: setNotice,
                        }
                      : {})}
                    validate={validate}
                    unavailable={unavailable}
                    details={id && <ContentDetails rules={rules} id={id} />}
                    openSource={
                      command.type === 'PurchaseItem' && id ? () => civilopedia.open(id) : undefined
                    }
                    dispatch={(action) =>
                      void run(action, `${label}: ${verb === 'Produce' ? 'queued' : 'purchased'}.`)
                    }
                  >
                    {movedSite ? 'Move' : verb}{' '}
                    {'tile' in item ? (
                      <>
                        {label.slice(0, label.lastIndexOf(' (tile '))} (tile{' '}
                        <Num value={item.tile} />)
                      </>
                    ) : (
                      label
                    )}
                    {currency === 'faith' && ' with Faith'}
                    {movedSite !== undefined && ` — lose ${movedSite.progress / 10} production`}
                  </ActionButton>
                );
              })}
            </details>
          ))}
          <details>
            <summary>Research</summary>
            {researchChoices(legal).map((command) => {
              const label = contentLabel(command.queue[0]!);
              return (
                <ActionButton
                  key={label}
                  action={command}
                  validate={validate}
                  unavailable={unavailable}
                  details={<ContentDetails rules={rules} id={command.queue[0]!} />}
                  dispatch={(action) => void run(action, `Researching ${label}.`)}
                >
                  Research {label}
                </ActionButton>
              );
            })}
            <ResearchTree
              pediaOptions={pediaOptions}
              state={state}
              rules={rules}
              civ={human}
              disabled={thinking}
              validate={validate}
              submit={(command, message) => void run(command, message)}
            />
          </details>
          <GreatPersonActions
            view={() => greatPeopleDashboard(state, visibleContext(), human)}
            rules={rules}
            cityName={(id) => cityName(state.cities[id]!)}
            civName={leaderName}
            civ={human}
            validate={validate}
            unavailable={unavailable}
            submit={(command, message) => void run(command, message)}
          />
          <PolicyTrees
            pediaOptions={pediaOptions}
            state={state}
            ctx={displayContext}
            civ={human}
            legal={thinking ? [] : legal}
            adopt={(command, name) => {
              if (settings.confirmPolicy) setPendingPolicy({ command, name });
              else void run(command, `Adopted ${name}.`);
            }}
          />
          {pendingPolicy && (
            <dialog
              ref={policyDialog}
              class="policy-dialog"
              aria-labelledby="policy-confirmation"
              onClose={() => setPendingPolicy(null)}
            >
              <h2 id="policy-confirmation">Adopt {pendingPolicy.name}?</h2>
              <p>Policies are permanent.</p>
              <form
                method="dialog"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (thinking || !validate(pendingPolicy.command).ok) return;
                  const skip = new FormData(event.currentTarget).has('skip');
                  playInput('ui.confirm');
                  policyDialog.current?.close();
                  if (skip) update({ confirmPolicy: false });
                  void run(pendingPolicy.command, `Adopted ${pendingPolicy.name}.`);
                }}
              >
                <p>
                  <label>
                    <input type="checkbox" name="skip" /> Don't ask again
                  </label>
                </p>
                <button type="button" onClick={() => policyDialog.current?.close()}>
                  Cancel
                </button>{' '}
                <ActionButton
                  action={pendingPolicy.command}
                  validate={validate}
                  unavailable={unavailable}
                  submit
                >
                  Confirm
                </ActionButton>
              </form>
            </dialog>
          )}
          {showDedication && dedication && (
            <DedicationPicker
              key={`${human}:${state.eras.world}:${gameId}`}
              era={dedication}
              forecast={dedicationForecast(state, displayContext, human)}
              transition={<EraTransition {...eraView} civName={leaderName} />}
              choices={legal.filter((command) => command.type === 'ChooseDedication')}
              choose={(command) => void run(command, 'Dedication chosen.')}
            />
          )}
          {firstHardBlocker === 'villageReward' &&
            !thinking &&
            villageOffer &&
            villageChoices.length > 0 && (
              <VillageReward
                key={villageOffer.tile}
                rules={rules}
                validate={validate}
                openSource={civilopedia.open}
                choices={villageChoices}
                excluded={
                  lastVillageReward && !villageOffer.options.includes(lastVillageReward)
                    ? lastVillageReward
                    : undefined
                }
                minimized={minimizedVillage === villageOffer}
                minimize={(value) => minimizeVillage(value ? villageOffer : null)}
                cityName={(id) => (state.cities[id] ? cityName(state.cities[id]!) : 'City')}
                choose={(command, message) => void run(command, message)}
              />
            )}
          {capturedCity && (
            <CapturePrompt
              key={captureKey}
              lesson={lessons.capture}
              city={capturedCity.id}
              civ={human}
              name={cityName(capturedCity)}
              population={capturedCity.population}
              founder={leaderName(capturedCity.founder)}
              loyalty={captureLoyaltyPreview(state, displayContext, capturedCity.id, human)}
              minimized={minimizedCapture === captureKey}
              minimize={(value) => minimizeCapture(value ? captureKey : undefined)}
              resolve={(command) =>
                void run(
                  command,
                  `${cityName(capturedCity)} ${{ keep: 'kept', raze: 'razed', liberate: 'liberated' }[command.choice]}.`,
                )
              }
              validate={validate}
            />
          )}
          {freeCity && (
            <FreeCityPrompt
              key={freeCityKey}
              city={freeCity.id}
              civ={human}
              name={cityName(freeCity)}
              population={freeCity.population}
              districts={freeCityDistricts.map(({ type }) => type)}
              buildings={freeCityDistricts.flatMap(({ buildings }) =>
                buildings.map(({ id }) => id),
              )}
              wonders={Object.entries(state.wonders.built)
                .filter(([, built]) => built.city === freeCity.id)
                .map(([id]) => id)}
              change={freeCityJoinPreview(state, displayContext, freeCity, human)}
              minimized={minimizedFreeCity === freeCityKey}
              minimize={(value) => minimizeFreeCity(value ? freeCityKey : undefined)}
              answer={(command) =>
                void run(
                  command,
                  command.accept
                    ? `${cityName(freeCity)} joined you.`
                    : 'Free City offer rejected.',
                )
              }
              validate={validate}
            />
          )}
          {proposal && (
            <ProposalPrompt
              key={proposalKey}
              proposal={proposal}
              cityName={(id) => (state.cities[id] ? cityName(state.cities[id]!) : 'City')}
              leaderName={leaderName}
              minimumTreatyTurns={rules.constants.DIP!.TREATY_MIN_TURNS!}
              minimized={minimizedProposal === proposalKey}
              minimize={(value) => minimizeProposal(value ? proposalKey : undefined)}
              answer={(command) =>
                void run(command, command.accept ? 'Proposal accepted.' : 'Proposal rejected.')
              }
              counter={async (command, request) => {
                if (await run(command, 'Proposal rejected.')) setDiplomacy({ request });
              }}
              validate={validate}
            />
          )}
          <button
            ref={religionDashboardTrigger}
            data-ui-id="top.faith"
            type="button"
            disabled={thinking}
            onClick={() => setReligionDashboardOpen(true)}
          >
            Religion dashboard · {state.civs[human]!.faith / 10} Faith
          </button>
          {religionDashboardOpen && (
            <ReligionDashboard
              view={religionDashboard(state, visibleContext(), human)}
              civ={human}
              civName={leaderName}
              cityName={(id) => cityName(state.cities[id]!)}
              colour={(id) => String(rules.records[id]?.colour ?? 'currentColor')}
              validate={validate}
              unavailable={unavailable}
              close={() => {
                setReligionDashboardOpen(false);
                requestAnimationFrame(() => religionDashboardTrigger.current?.focus());
              }}
              pantheon={
                canChoosePantheon
                  ? () => {
                      setReligionDashboardOpen(false);
                      setPantheonOpen(gameId);
                    }
                  : undefined
              }
              religion={
                canChooseReligion
                  ? () => {
                      setReligionDashboardOpen(false);
                      setReligionOpen(gameId);
                    }
                  : undefined
              }
              founding={foundingChoices.length > 0}
              buy={(command, item) => void run(command, `${contentLabel(item)}: purchased.`)}
            />
          )}
          {canChoosePantheon && (
            <button type="button" onClick={() => setPantheonOpen(gameId)}>
              Choose a pantheon
            </button>
          )}
          {canChoosePantheon && pantheonOpen === gameId && (
            <PantheonPicker
              choices={pantheonChoices}
              faith={state.civs[human]!.faith}
              cost={rules.constants.REL!.PANTHEON_COST!}
              close={() => setPantheonOpen(undefined)}
              choose={(command) => {
                setPantheonOpen(undefined);
                void run(command, 'Pantheon founded.');
              }}
            />
          )}
          {canChooseReligion && (
            <button type="button" onClick={() => setReligionOpen(gameId)}>
              {foundingChoices.length ? 'Found a religion' : 'Enhance religion'}
            </button>
          )}
          {canChooseReligion && religionOpen === gameId && (
            <ReligionPicker
              choices={religionChoices}
              nameLimit={rules.constants.REL!.RELIGION_NAME_MAX!}
              validate={validate}
              cityName={(id) => cityName(state.cities[id]!)}
              close={() => setReligionOpen(undefined)}
              choose={async (command) => {
                if (
                  await run(
                    command,
                    command.type === 'FoundReligion' ? 'Religion founded.' : 'Religion enhanced.',
                  )
                )
                  setReligionOpen(undefined);
              }}
            />
          )}
          <div
            onContextMenu={(event) => {
              event.preventDefault();
              endTurn(true);
            }}
            onClickCapture={(event) => {
              if (event.shiftKey) {
                event.preventDefault();
                event.stopPropagation();
                endTurn(true);
              }
            }}
          >
            <ActionButton
              className="action end"
              uiId="endTurn"
              action={{ type: 'EndTurn', civ: human, force: true }}
              validate={validate}
              unavailable={unavailable}
              dispatch={(action) => void run(action, 'New turn started.')}
            >
              End Turn
            </ActionButton>
          </div>
        </aside>
      </div>
      {lessons.view}
      {forceEndOpen && (
        <ForceEnd
          labels={softBlockerLabels(
            getBlockers(state, human, displayContext),
            proposal && leaderName(proposal.from),
          )}
          close={() => setForceEndOpen(false)}
          confirm={() => {
            setForceEndOpen(false);
            endTurn(true, true);
          }}
        />
      )}
      {civilopedia.view}
      {options.view}
      {!city && !notifications.summaryOpen && (
        <NotificationStack center={notifications} jump={jumpToNotification} />
      )}
      <TurnSummary center={notifications} jump={jumpToNotification} cityOpen={Boolean(city)} />
      {notifications.open && <NotificationLog center={notifications} jump={jumpToNotification} />}
      {eraOpen && (
        <EraDashboard
          {...eraView}
          civName={leaderName}
          explored={(tile) => game.fog(tile) !== 'unexplored'}
          jump={(tile) => {
            setEraJump({ tile });
            setEraOpen(false);
          }}
          close={() => setEraOpen(false)}
        />
      )}
      {trade && (
        <TradeRoutes
          {...trade}
          state={state}
          civ={human}
          capacity={game.tradeCapacityBreakdown()}
          feedback={notice}
          diagnostics={game.routeDiagnostics}
          isVisible={(tile) => game.fog(tile) === 'visible'}
          preview={previewTradePath}
          validate={validate}
          submit={run}
          close={closeTrade}
        />
      )}
      {reportsOpen && (
        <Reports
          initialTab={reportsTab}
          state={state}
          ctx={displayContext}
          civ={human}
          back={shortcut('back')}
          shortcut={shortcut('reports')}
          needsOrders={
            new Set(
              blockers.flatMap(({ kind, unit }) =>
                kind === 'unitsNeedOrders' && unit !== undefined ? [unit] : [],
              ),
            )
          }
          close={() => {
            setReportsOpen(false);
            setReportsTab(undefined);
          }}
          city={(id) => {
            setReportsOpen(false);
            setReportsTab(undefined);
            select(null);
            showCity(id);
            setEraJump({ tile: state.cities[id]!.tile });
          }}
          unit={(id) => {
            setReportsOpen(false);
            setReportsTab(undefined);
            showCity(null);
            select(id);
            setEraJump({ tile: state.units[id]!.tile });
          }}
          upgrade={async (command, gold) => {
            const quote = reportUpgrades(game.state, displayContext, human).find(
              ({ unit }) => unit === command.unit,
            );
            if (!quote || quote.gold > gold) return 'quoteChanged';
            const result = await dispatch(command, 'Unit upgraded.');
            return result?.ok ? undefined : (result?.reason ?? 'Upgrade unavailable');
          }}
        />
      )}
      {cityStatesOpen && (
        <CityStateActions
          state={state}
          ctx={displayContext}
          civ={human}
          leaderName={leaderName}
          validate={validate}
          submit={(command, message) => void run(command, message)}
          close={() => setCityStatesOpen(false)}
        />
      )}
      {diplomacy && (
        <Diplomacy
          key={diplomacy.leader ?? diplomacy.request?.other ?? 'overview'}
          {...diplomacy}
          reply={diplomacyReply}
          state={state}
          ctx={displayContext}
          civ={human}
          leaderName={leaderName}
          cityName={(id) => (state.cities[id] ? cityName(state.cities[id]!) : 'City')}
          validate={validate}
          submit={(command) => void run(command, 'Proposal sent.')}
          dispatch={(command) => void run(command, '')}
          close={() => {
            setDiplomacy(undefined);
            setDiplomacyReply('');
          }}
        />
      )}
      {leaderMessage && !pendingPromise && (
        <LeaderMessage
          key={leaderMessage.key}
          notice={leaderMessage}
          state={state}
          name={leaderName(leaderMessage.speaker)}
          close={() => setLeaderMessages((queue) => queue.slice(1))}
          open={() => {
            setDiplomacy({ leader: leaderMessage.speaker });
            setDiplomacyReply('');
            setLeaderMessages((queue) => queue.slice(1));
          }}
        />
      )}
      {pendingPromise && (
        <PromiseWarning
          command={pendingPromise.command}
          promises={promiseBreaks(state, rules, pendingPromise.command)}
          rules={rules}
          leaderName={leaderName}
          validate={validate}
          cancel={() => setPendingPromise(undefined)}
          confirm={() => {
            setPendingPromise(undefined);
            void run(pendingPromise.command, pendingPromise.message, true);
          }}
        />
      )}
    </main>
  );
}

render(<App />, root);
