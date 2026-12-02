export const meta = {
  name: 'civ-plan-design-spec',
  description: 'Write the game design specification: spine (content registry, tech tree, architecture), 20 system documents with implementer review and fixes, then cross-document consistency checks and fixes',
  phases: [
    { title: 'Spine', detail: 'content registry + 40-tech tree; code architecture + ADRs' },
    { title: 'Spine check', detail: 'verify the tech tree and registry cover every unlock and match the rulings' },
    { title: 'Write', detail: '20 system design documents' },
    { title: 'Review', detail: 'one implementer-eye reviewer per document' },
    { title: 'Fix', detail: 'apply review findings per document' },
    { title: 'Consistency', detail: '6 cross-document lenses' },
    { title: 'Reconcile', detail: 'one fixer per document with consistency findings' },
  ],
}

const P = '/home/dabest/gamedev/plan'
const R = P + '/research'
const REPO = P + '/repo'
const D = REPO + '/docs/design'
const ARCH = REPO + '/docs/architecture.md'
const ADR = REPO + '/docs/adr'

const r = k => R + '/' + k + '.md'
const CHECKS = R + '/_work/checks'

const CORE = [
  'Read these first, in this order; they are binding:',
  '1. ' + P + '/decisions.md: the user\'s design decisions (requirements).',
  '2. ' + P + '/canonical-rulings.md: the planner\'s rulings where research conflicted, plus technical rulings. Its precedence list says what wins when sources disagree.',
  '3. ' + D + '/README.md: conventions every design document follows (rule IDs, content IDs, integer tenths, constants tables, the 12 required sections).',
].join('\n')

const CONTEXT = [
  '## Project',
  'We are writing the implementation plan for a compact Civilization VI-style 4X game for the browser: one human against one to three AI civilizations on a hex map, about 200 turns, six eras (Ancient to Modern), 40 technologies. A cloud coding agent (Devin or similar) will build it from this plan, one pull-request-sized work package at a time, in TypeScript (Vite, PixiJS map, Preact interface). The plan lives in ' + P + '; the files destined for the game repository live in ' + REPO + '. The design documents in ' + D + ' are the rulebook: the coding agent implements and tests exactly what they say, so they must be complete, exact and unambiguous. The research behind them is in ' + R + ' (reports with franchise numbers, player feedback and recommendations; `_check-*.md` files reconcile them; ' + CHECKS + ' holds the cross-check simulation outputs).',
  'The user asked that balance be based on the Civilization franchise and on online player feedback. Every system the user chose is included in compact form; nothing the user chose may be cut, and nothing the decisions cut may come back.',
].join('\n')

const FILE_RULES = [
  'File rules: write only the files you are told to write. Write a complete first version early, then refine it in place, so an interruption does not lose the work. Do not put downloaded material or scratch scripts in the repo folder; use ' + R + '/_work/spec/<your-file-stem>/ for scratch work. If the Write tool refuses a file, do not try to get around the refusal; put the full file content in the refusedFiles field of your structured output instead and the orchestrator will save it.',
].join('\n')

const REFUSED = {
  type: 'array',
  description: 'Only if the Write tool refused a file: its absolute path and complete content',
  items: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] },
}

const WRITE_SCHEMA = {
  type: 'object',
  properties: {
    files: { type: 'array', items: { type: 'string' }, description: 'Absolute paths of files written or changed' },
    summary: { type: 'string', description: 'At most 120 words: what the document specifies and the main design choices' },
    newRegistryIds: { type: 'array', items: { type: 'string' }, description: 'Content IDs you needed that were not in the registry (you must also have added them to content-registry.md)' },
    openIssues: { type: 'array', items: { type: 'string' }, description: 'Anything you could not settle and that needs a planner decision, one sentence each' },
    refusedFiles: REFUSED,
  },
  required: ['files', 'summary', 'newRegistryIds', 'openIssues'],
}

const ISSUE_ITEM = {
  type: 'object',
  properties: {
    file: { type: 'string', description: 'File name of the document that must change, e.g. cities.md, technology.md, content-registry.md, architecture.md' },
    severity: { type: 'string', enum: ['blocker', 'major', 'minor'] },
    location: { type: 'string', description: 'Rule ID or section' },
    problem: { type: 'string' },
    fix: { type: 'string', description: 'The concrete change to make, with exact values where relevant' },
  },
  required: ['file', 'severity', 'location', 'problem', 'fix'],
}
const ISSUES_SCHEMA = {
  type: 'object',
  properties: {
    issues: { type: 'array', items: ISSUE_ITEM },
    verdict: { type: 'string', description: 'One or two sentences on overall readiness' },
  },
  required: ['issues', 'verdict'],
}
const FIX_SCHEMA = {
  type: 'object',
  properties: {
    files: { type: 'array', items: { type: 'string' } },
    applied: { type: 'integer' },
    rejected: { type: 'array', items: { type: 'string' }, description: 'Issues not applied, each with the reason' },
    openIssues: { type: 'array', items: { type: 'string' }, description: 'Needs a planner decision' },
    refusedFiles: REFUSED,
  },
  required: ['files', 'applied', 'rejected', 'openIssues'],
}

// ---------------------------------------------------------------- Spine
phase('Spine')

const registryPrompt = [
  CONTEXT, '', CORE, '',
  '## Your task: the content registry and the technology tree',
  'You write the two documents every other writer builds on: ' + D + '/content-registry.md (prefix REG) and ' + D + '/technology.md (prefix TECH). About 20 other agents will write the system documents next and must use your content IDs and tech homes, so be complete and decisive.',
  '',
  '### content-registry.md',
  'One table per category listing every content item in the game, with columns: ID (`category.name`), display name, era, unlocked by (tech ID, or "start", "civ.X unique", "policy", "belief" and so on), owning document (which design doc specifies it), one-line description. Categories: terrains (`ter`), features (`feat`), resources (`res`: bonus, luxury, strategic with the reveal tech), improvements (`imp`), units (`unit`, including civilian, religious and great-person unit kinds and uniques), districts (`dist`), buildings (`bld`, with their district), wonders (`won`, 18), projects (`proj`, including the three space components and Utopia), technologies (`tech`, 40), eras (`era`), policy trees (`pol` tree openers only; individual policies belong to culture-policies.md), great-person classes (`gp`, classes only), civilizations and leaders (`civ`, 6), city-states (`cs`), natural wonders (`nw`), promotions classes (classes only). Draw the lists from the research: units from canonical-rulings section C; districts, buildings and wonders from ' + r('districts') + ' (with costs per the economy check ' + r('_check-economy-pacing') + '); resources and improvements from ' + r('economy') + ', ' + r('_check-completeness') + ' G7, ' + r('late-units-naval') + ' (strategic) and ' + r('mapgen') + ' (resource counts); civilizations and uniques from ' + r('policies-civs') + '; city-states and natural wonders from ' + r('trade-citystates-wonders') + '; religion units from ' + r('religion') + '; great-person classes from ' + r('civ6-extras') + '. Do not invent systems; include only what the research and rulings support.',
  '',
  '### technology.md',
  'Follow the 12 required sections. It must contain:',
  '- The full 40-tech tree per canonical ruling A11 and section C: Ancient 10 techs (5 at cost 16, 5 at 40), then 6 per era. For each tech: ID, name, era, column, row (for drawing), prerequisites (at most two, from earlier columns; prefer the previous column; no line crossings if you can manage), cost, everything it unlocks (by content ID: units, buildings, districts, wonders, improvements, resource reveals, projects, abilities such as embarkation or ocean travel, policy-tree unlocks), its eureka trigger (a concrete in-game event the rules engine can detect, chosen from ' + r('civ6-extras') + ' where possible) and the eureka event hook name. Every unlock named in any research report or ruling must have a home; list what you merged or dropped and why.',
  '- The tree drawn as an ASCII or Mermaid diagram by column.',
  '- Research rules: choosing research, science accumulation, overflow, switching, eureka application (30%; eureka before or during research), catch-up discount, Future Tech, era membership (how a civilization\'s era is determined is owned by eras-ages.md; just reference it), tech-related constants.',
  '- Verify arithmetic with a short script (in ' + R + '/_work/spec/technology/): per-era totals, total 13,000 nominal, prerequisite graph acyclic, every tech reachable, columns consistent.',
  '- Test scenarios with exact numbers.',
  FILE_RULES,
  'Return the structured summary; your return value is data for a script.',
].join('\n')

const archPrompt = [
  CONTEXT, '', CORE, '',
  '## Your task: the code architecture and the initial ADRs',
  'Write ' + ARCH + ' (prefix ARCH) and architecture decision records in ' + ADR + '/ (Nygard format: Title, Status, Context, Decision, Consequences; one page each). Sources: ' + r('tech-arch') + ' (primary), ' + r('engine-art') + ' 3.1 and 3.7 (stack, pins, rendering budget), ' + r('agent-workflow') + ' 3.2 to 3.7 (repository layout, lanes, hot spots, generated registries, CI), ' + r('ai') + ' 3.1 and 3.7 (AI module shape and performance), and canonical rulings D1 to D8. Skim the other reports\' recommendation sections so the state model covers every system the user chose: map and tiles, cities, districts, buildings, wonders, units and combat, technology and eurekas, eras and ages, culture and policies, religion, great people, loyalty, trade routes, city-states, diplomacy, barbarians and villages, natural wonders, victory, AI memory.',
  '',
  'architecture.md must contain:',
  '- Stack with exact version pins and the reason for each; repository layout (directories and what lives in each); npm scripts.',
  '- Module list and dependency DAG (core, rules/<system>, ai, client/render, client/ui, client/audio, data, tools, tests) with lint-enforced import boundaries. Lanes A to H for parallel work packages and which modules each lane owns. Hot-spot (contract) files and the generated-registry pattern so parallel work packages add files rather than edit shared ones.',
  '- The data model: TypeScript interfaces for the complete GameState (every system\'s slice, with field names and types), the integer-tenths numeric type, IDs, the Breakdown type, the RNG state. It must be a real, compilable-looking sketch, not prose.',
  '- Commands and events: the full catalogue of Command types (every player and AI action across every system, with payload fields) and Event types (every state change the UI, audio, notifications and replay react to). applyCommand / validateCommand / legalCommands contracts.',
  '- The turn structure: player phase, AI phase (Web Worker planning, main-thread revalidation), and the exact processRound order of per-turn processing across all systems (yields, growth, production, research, culture, faith, borders, loyalty, great people, era score, trade routes, city-state envoys, barbarians, diplomacy timers, victory checks, autosave). Systems will fill in details in their own documents; your order is the contract.',
  '- Determinism rules (no Math.random/Date/transcendental Math in core, rules, ai; committed integer tables such as the combat damage table and the AI power table), the RNG streams, state hashing, save format (IndexedDB, gzip JSON, schema version and migrations), the ruleset loading and JSON Schema validation of data/rules/*.json.',
  '- Client architecture: rendering layers and chunking with PixiJS, camera, picking, animation queue and AI-turn presentation, UI state with Preact signals, the tooltip/Breakdown system, input and hotkey routing, the window.__game debug API used by tests.',
  '- Performance budgets and how they are measured.',
  '- Test architecture overview (testing-balance.md will hold the details): Vitest unit, property, acceptance and golden tests, determinism job, headless AI simulation CLI, Playwright end-to-end with screenshots.',
  '',
  'ADRs to write: 0001 web stack (TypeScript, Vite, PixiJS, Preact), 0002 deterministic command-based rules engine, 0003 integer tenths for game numbers, 0004 hex layout (pointy-top, odd-r storage, axial algorithms, no wrap), 0005 game data in schema-validated JSON, 0006 AI planning in a Web Worker, 0007 art direction (Kenney Hexagon Kit + game-icons glyphs), 0008 work-package process and CI guard. Name files NNNN-kebab-title.md.',
  FILE_RULES,
  'Return the structured summary; your return value is data for a script.',
].join('\n')

const spine = await parallel([
  () => agent(registryPrompt, { label: 'spine:registry+tech', phase: 'Spine', schema: WRITE_SCHEMA }),
  () => agent(archPrompt, { label: 'spine:architecture', phase: 'Spine', schema: WRITE_SCHEMA }),
])
const refused = []
spine.filter(Boolean).forEach(s => (s.refusedFiles || []).forEach(f => refused.push(f)))

phase('Spine check')
const spineCheck = await agent([
  CONTEXT, '', CORE, '',
  '## Your task: verify and fix the registry and the technology tree',
  'Read ' + D + '/content-registry.md and ' + D + '/technology.md, and skim ' + ARCH + '. Then check, and fix in place in content-registry.md and technology.md (do not edit architecture.md; report issues with it in openIssues):',
  '1. Every unit, district, building, wonder, improvement, resource, project and ability named in canonical-rulings.md and in the "Recommendations" sections of the research reports in ' + R + ' has a registry entry and a tech home (or a stated non-tech unlock), unless the rulings or decisions cut it. Grep the reports to be thorough.',
  '2. Tech costs per canonical ruling A11; 40 techs split 10/6/6/6/6/6; prerequisites acyclic and reachable; the military consequences in rulings section C applied; units in each era arrive in the right era; Rocketry last; the space components and Utopia have their prerequisites.',
  '3. Strategic resources are revealed before the units that need them; every policy tree and district has an unlock; nothing the user chose lacks content.',
  '4. IDs follow the README conventions, are unique, and display names are consistent.',
  'Run a script for the arithmetic and graph checks (in ' + R + '/_work/spec/spine-check/).',
  FILE_RULES,
].join('\n'), { label: 'spine:check', phase: 'Spine check', schema: FIX_SCHEMA })
if (spineCheck) (spineCheck.refusedFiles || []).forEach(f => refused.push(f))

// ---------------------------------------------------------------- Design documents
const DOCS = [
  { file: 'map.md', prefix: 'MAP', title: 'Map generation, start placement and visibility', words: '5,000 to 8,000',
    scope: 'Map sizes and types (canonical B8), hex coordinate conventions (refer to ARCH for code), the full generation pipeline with parameters (elevation, land mask per map type and continents layout, latitude terrain bands with exact shares, hills and mountains, features, rivers on hex edges, lakes, coasts), resource placement (counts per category and per type, spacing, guarantees such as Niter, Coal and Oil within 6 tiles of each major), placement of natural wonders, city-state sites and tribal villages (counts per B7; their effects belong to world.md and city-states.md), legal barbarian camp sites (spawn rules belong to world.md), start positions and normalisation, the automated fairness acceptance test, and visibility and sight rules (sight radii, heights, what blocks sight, fog states).',
    notScope: 'Terrain yields and movement costs (tiles-improvements.md); what natural wonders and villages do (world.md); civilization start biases are defined in civilizations.md but applied here.',
    inputs: ['mapgen', 'world-systems', 'trade-citystates-wonders', 'late-units-naval', 'economy'], extra: 'Also read ' + CHECKS + '/map_out.md and canonical rulings B7, B8 and section C.' },
  { file: 'tiles-improvements.md', prefix: 'TILE', title: 'Tiles, resources, improvements, builders and roads', words: '5,000 to 8,000',
    scope: 'Terrain and feature yields (Civ VI additive per ruling A8), fresh water and coast definitions, movement costs per terrain and feature, river crossing, every resource with its yield on the tile, improved yield, the improvement that works it, luxury amenity effect and strategic slots (strategic slot rules in units-combat.md), every improvement with valid terrain, yields, tech upgrades and housing, builders (charges, actions, removing features, chopping and harvesting yields under the cap in districts.md), roads and railroads (who builds them, movement effect, era tiers, maintenance if any), pillaging and repairing improvements and roads, forts if kept.',
    notScope: 'Districts and their adjacency (districts-buildings-wonders.md); trader road-laying details (trade.md, but road movement rules are here); combat effects of terrain (units-combat.md).',
    inputs: ['economy', '_check-economy-pacing', '_check-completeness', 'districts', 'trade-citystates-wonders', 'late-units-naval', 'mapgen'], extra: 'Completeness G7 is the starting point for improvements and resources.' },
  { file: 'cities.md', prefix: 'CITY', title: 'Cities: founding, territory, growth, housing, amenities, production, gold and capture', words: '6,000 to 9,000',
    scope: 'Founding rules and minimum distance, city centre yields, the Palace (ruling A10), territory and border growth and tile purchase (ruling A9), citizens and the automatic citizen governor with locks and focus options, specialists and slots, food and growth formula, starvation, housing and amenities rules and thresholds (ruling B1; the per-building numbers live in districts-buildings-wonders.md but the full list of sources must be referenced), production: queue, overflow, repeat, switching penalties, purchase with gold (ruling A5) and faith (per religion.md), the gold economy (income sources, building maintenance, city upkeep A7, unit upkeep A6 by reference, deficit handling), city connections if used, city HP and defence by reference to units-combat.md, capture, raze, liberate and keep rules (completeness G2, ruling B2), city names, capitals and the Palace returning on recapture.',
    notScope: 'District and building content (districts-buildings-wonders.md); loyalty mechanics (loyalty.md); city combat (units-combat.md).',
    inputs: ['economy', 'districts', '_check-economy-pacing', '_check-completeness', 'civ6-extras'], extra: 'The economy report was written for a game without districts; apply the economy check and the rulings where it disagrees.' },
  { file: 'districts-buildings-wonders.md', prefix: 'DIST', title: 'Districts, buildings, world wonders and district projects', words: '7,000 to 10,000',
    scope: 'Every district (8 specialty plus Aqueduct, plus any the research supports) with unlock, cost formula (ruling A2), the 40% discount rule, population limit, placement rules, adjacency bonuses (exact sources and values), what happens to the tile, pillage and repair; every building by district and tier with cost (economy-check table), yields, maintenance, housing, amenities, great-person points, specialist slots, great-work slots, area-of-effect range; the 18 world wonders with era, cost (ruling A3), placement requirement and exact effect, the one-per-world race and what happens to production when a rival completes a wonder first; district projects (not victory projects) with costs and effects; chopping cap; the district-planning data the AI and the suggested-pins feature use (the planning algorithm itself belongs to ai.md).',
    notScope: 'Victory projects (victory-flow.md); housing and amenity thresholds (cities.md); Holy Site religion rules (religion.md).',
    inputs: ['districts', '_check-economy-pacing', '_check-completeness', 'world-systems', 'religion', 'policies-civs'] },
  { file: 'units-combat.md', prefix: 'UNIT', title: 'Units, movement, combat, promotions and strategic resources', words: '8,000 to 11,000',
    scope: 'The complete unit roster table across all six eras (canonical section C, ruling B10, costs per A1): class, era, unlocking tech, CS, RS, bombard, range, movement, sight, cost, resource, upkeep, upgrade target, upgrade cost formula; civilian and support units (settler, builder, trader by reference, religious units by reference to religion.md, great-person units by reference to great-people.md); unit stacking (one military plus one civilian per tile), movement points and Civ VI movement rules, zone of control, embarkation and naval movement, coast versus ocean access; the combat formula with the committed integer damage table, randomness (ruling B9), every modifier (terrain, river, fortify, flanking, support, wounded penalty, class bonuses, era, difficulty bonus against barbarians B5), ranged and bombard attacks, attack movement rules, line of sight rule, city and Encampment combat (city strength, walls tiers and HP, package F3, city ranged strike, capture), healing, XP, promotion trees per class with every promotion\'s effect, upgrades and obsolescence, strategic resource slots, pillaging by units, unit actions list (fortify, sleep, skip, heal, pillage, upgrade, delete, embark), capturing civilians, barbarians\' unit rules by reference to world.md.',
    notScope: 'Unique units (civilizations.md, but their stats must follow this document\'s rules); AI tactics (ai.md).',
    inputs: ['combat', 'late-units-naval', 'tech-arch', '_check-completeness'], extra: 'Also read ' + CHECKS + '/roster_out.md, combat_out.md, siege_grid5_out.md and hits_out.md (the military cross-check; its unit costs at 2/3 are superseded by ruling A1).' },
  { file: 'eras-ages.md', prefix: 'ERA', title: 'Eras, era score, golden and dark ages, dedications', words: '3,500 to 5,500',
    scope: 'How each civilization\'s era and the world era are determined, era transitions and their timing, the era-score sources with exact points, golden/normal/dark/heroic age thresholds and effects, dedications (3 to 4) with exact effects, the timeline record of moments, notifications.',
    notScope: 'Loyalty numbers (loyalty.md, which reads the age multipliers from here).',
    inputs: ['civ6-extras', '_check-economy-pacing', 'player-feedback'] },
  { file: 'culture-policies.md', prefix: 'POL', title: 'Culture, social policies, great works and the culture victory', words: '5,000 to 7,500',
    scope: 'Culture sources (by reference to buildings and districts), policy trees (5 or 6 trees of about 5 policies with openers and finishers, each policy with an ID and exact effect), tree unlock conditions, the policy cost formula (ruling A12) and free policies, adoption rules, great works and slots if the research keeps them, the culture victory condition and the Utopia project (ruling A12; victory-flow.md references this).',
    notScope: 'Border growth from culture (cities.md).',
    inputs: ['policies-civs', '_check-economy-pacing', 'districts', 'civ6-extras'] },
  { file: 'religion.md', prefix: 'REL', title: 'Faith and religion', words: '5,000 to 7,500',
    scope: 'Faith sources, pantheons and their beliefs, founding a religion (great prophet, threshold per ruling B3), how many religions can exist, every belief with exact effect, passive pressure and spread rules, religious units (missionary, apostle if kept, inquisitor if kept) with costs and charges, trade-route spread, faith purchases, follower and founder effects, interactions with loyalty, amenities and diplomacy.',
    notScope: 'Theological combat and religious victory (cut by the decisions).',
    inputs: ['religion', '_check-economy-pacing', 'civ6-extras'] },
  { file: 'great-people.md', prefix: 'GP', title: 'Great people', words: '4,500 to 7,000',
    scope: '6 or 7 great-person classes, point sources, the cost ladder per class and era (ruling B3), the roster of named great people per class and era with exact one-off effects, recruitment, passing, patronage with gold and faith, the great-person unit and its activation rules, great works produced by artists (if kept in culture-policies.md).',
    notScope: 'Great prophet founding rules (religion.md references this document for points).',
    inputs: ['civ6-extras', 'religion', '_check-economy-pacing', 'districts'] },
  { file: 'loyalty.md', prefix: 'LOY', title: 'Loyalty, free cities and occupation', words: '3,500 to 5,000',
    scope: 'Loyalty pressure formula (ruling B2: range 6, falloff 7 - d), every modifier (age multipliers from eras-ages.md, amenities, garrisons, policies, religion if any), per-turn cap, thresholds and yield effects, rebellion and free cities, free cities joining a civilization, captured cities and occupation, the loyalty lens data.',
    notScope: 'Keep/raze/liberate (cities.md).',
    inputs: ['civ6-extras', '_check-economy-pacing', '_check-completeness'] },
  { file: 'trade.md', prefix: 'TRADE', title: 'Traders and trade routes', words: '3,500 to 5,500',
    scope: 'Trader unit, route capacity, range over land and sea, destinations, the route yield formula for domestic, international and city-state routes, auto-renew (anti-slog ruling B12), road laying by traders, trading posts, route duration, plundering at war, religion spread by routes (by reference), diplomatic effects of routes.',
    notScope: 'Road movement (tiles-improvements.md).',
    inputs: ['trade-citystates-wonders', '_check-economy-pacing'] },
  { file: 'city-states.md', prefix: 'CS', title: 'City-states', words: '4,000 to 6,000',
    scope: 'City-state types and the roster (about 8, with counts per game from ruling B7 and how they are drawn), envoys (sources, accrual, sending), thresholds and type bonuses, suzerainty and the unique suzerain bonus each, quests, levying their military, city-state behaviour rules (borders, defence, joining the suzerain\'s wars; the decision logic belongs to ai.md), conquest and liberation of city-states, city-states in diplomacy.',
    notScope: 'Major-civ diplomacy (diplomacy.md).',
    inputs: ['trade-citystates-wonders', 'diplomacy', 'world-systems'], extra: 'Also apply the city-state AI notes in canonical rulings section C.' },
  { file: 'diplomacy.md', prefix: 'DIP', title: 'Diplomacy between civilizations', words: '6,000 to 9,000',
    scope: 'First contact, relationship score built from visible modifiers (table of modifiers with values and decay), relationship states, every diplomatic action with preconditions and effects (declare war with casus belli if kept, peace, denounce, declaration of friendship, open borders, embassies or delegations if kept, defensive pact, alliance and its levels or types, joint war, research or other agreements if kept), deal items and the exploit-resistant AI valuation formulas, warmonger and grievance rules, war score, peace terms and minimum war length (ruling B11: 5 turns), war weariness by reference (cities.md / districts amenity rule), AI decision thresholds referenced to ai.md, the information the player sees.',
    notScope: 'City-states (city-states.md); AI personality definitions (civilizations.md).',
    inputs: ['diplomacy', 'world-systems', '_check-completeness', 'ai'] },
  { file: 'world.md', prefix: 'WORLD', title: 'Barbarians, tribal villages and natural wonders', words: '3,500 to 5,500',
    scope: 'Barbarian camps and raiders with the exact parameters of ruling B6, unit selection, behaviour rules (the movement and target logic is shared with ai.md tactics), camp clearing and rewards; tribal villages: reward table with probabilities and exact rewards (research gives a random eureka per B7), restrictions; natural wonders: the list with yields, effects, movement and placement data (placement algorithm in map.md), discovery rewards and era score.',
    notScope: 'Map placement (map.md).',
    inputs: ['world-systems', 'trade-citystates-wonders', 'ai', 'civ6-extras'] },
  { file: 'civilizations.md', prefix: 'CIV', title: 'The six civilizations', words: '4,500 to 7,000',
    scope: 'Six civilizations covering military, science, culture, naval/trade, religion and expansion play: civ ID, leader name, colours (primary and secondary), civ ability and leader ability (or one combined ability, as the research recommends) with exact effects, unique unit or unique building/district/improvement with full stats following units-combat.md and districts-buildings-wonders.md (costs per ruling A1), start bias (limited per the map report), AI personality (the five multipliers from ai.md plus preferred victory focus and an agenda-like preference that the player can see), city name lists (12 or more per civ), short Civilopedia blurb.',
    notScope: 'General AI logic (ai.md).',
    inputs: ['policies-civs', 'mapgen', 'ai', 'engine-art', 'combat'], extra: 'Canonical rulings section C lists the unique units the military check validated.' },
  { file: 'victory-flow.md', prefix: 'VIC', title: 'Victory, defeat, game setup, difficulty, turn structure and game end', words: '5,000 to 7,500',
    scope: 'Domination, science and culture victory conditions (rulings A12 to A14), the three space components, elimination and defeat, victory warnings (A16), the score formula used for display and the Hall of Fame (A15), retire, game setup options (civ, opponents 1 to 3, map size and type, difficulty, seed) and their validation, the four difficulty levels with every number (B5; AI behaviour differences by reference to ai.md), the turn structure as players experience it (start of turn, end-turn blockers, AI turns, turn summary) consistent with ARCH processRound, end-of-game screens and statistics, replay map data, save, load and autosave rules.',
    notScope: 'The UI screens themselves (ui-ux.md).',
    inputs: ['world-systems', '_check-completeness', 'player-feedback', '_check-economy-pacing', 'policies-civs'] },
  { file: 'ai.md', prefix: 'AI', title: 'AI opponents', words: '9,000 to 13,000',
    scope: 'The complete AI: architecture and turn order, performance limits (all AI turns at most 2 s in total), personalities, victory focus, settle-site scoring, research choice, city production utility including districts (planCity layout planner), buildings, wonders, units and projects, builder and scout automation (shared with the player\'s automation), the strength metric and influence and danger maps, posture state machine and war operations including siege launch by forward simulation, army template, tactical scoring, naval tier 1 and tier 2 landings, religion AI, trade AI, policy AI, great-people AI, diplomacy AI (war gates, peace by war score, deals, friendships, alliances, denouncements, victory denial), city-state AI, loyalty-aware decisions and keep/raze/liberate, amenities and housing responses, promotions and upgrades, barbarian behaviour, difficulty differences, debug overlays, and the headless acceptance tests for AI behaviour.',
    notScope: 'Rule mechanics (the other documents); the AI must play by the same rules as the human apart from the difficulty bonuses.',
    inputs: ['ai', 'diplomacy', 'districts', 'religion', 'trade-citystates-wonders', 'policies-civs', 'late-units-naval', 'civ6-extras', 'combat'], extra: 'Canonical ruling B11 and the "AI coverage the AI writer must add" list in rulings section C are mandatory. Also read ' + CHECKS + '/siege_grid5_out.md. Other writers are producing the rule documents in parallel; refer to rules by document and section names and keep the AI decisions consistent with the research recommendations they derive from.' },
  { file: 'ui-ux.md', prefix: 'UI', title: 'User interface and experience', words: '8,000 to 12,000',
    scope: 'Every screen and panel with its layout, contents, controls and states: main menu, setup, loading, map HUD (top bar yields, era, turn, victory progress), unit panel and actions, city banner, city screen (yields with Breakdowns, worked tiles, production queue, purchase, buildings, districts, citizens and specialists, housing and amenities, loyalty), district and wonder placement with adjacency preview, production chooser, tech tree, policy screen, religion screen, great-people screen, trade-route screen, diplomacy (leader list, leader screen with attitude reasons, deal screen, war and peace), city-states screen, eras and timeline, victory progress, notifications and the turn summary, end-turn button states and blockers, combat preview, lenses (yields, settler, religion, loyalty, appeal or district adjacency, resources, borders), minimap, tooltips and the Breakdown display, hotkeys and mouse controls, onboarding hints and Civilopedia, settings (audio, UI scale, animation speed, autosave), accessibility (colour-blind-safe palette, keyboard access), end screens, save and load, credits. State for each screen which rules and commands it uses, which events update it, and the screenshot fixtures that will test it.',
    notScope: 'Art assets and audio (art-audio.md); the code architecture (ARCH).',
    inputs: ['tech-arch', 'player-feedback', '_check-completeness', 'engine-art'] },
  { file: 'art-audio.md', prefix: 'ART', title: 'Art direction, asset pipeline, animation and audio', words: '4,500 to 7,000',
    scope: 'Art direction (ruling D5), hex geometry and sprite crop and anchor numbers, the map element to sprite table, palette remapping, the glyph badge system for units, districts, wonders, resources, yields, techs, policies, beliefs, great people and leaders, civ colours, the vendoring procedure with URLs and licences, manifest and sources files, the art build tool and its outputs, credits and the licence check, the calibration screenshot test, animations (unit movement, combat, city founding, notifications) with timings and the speed setting, the audio engine, the event-to-sound table, music playlists per era and war, formats and loudness.',
    notScope: 'Screen layouts (ui-ux.md).',
    inputs: ['engine-art', 'tech-arch'] },
  { file: 'testing-balance.md', prefix: 'TEST', title: 'Testing, simulation and balance', words: '5,000 to 7,500',
    scope: 'Test types and where they live (unit, property, acceptance, golden, determinism, headless AI simulation, end-to-end with screenshots), the fixture ruleset and the makeState ASCII-map helper, golden-hash rules, the simulation CLI and its report, the CI jobs and thresholds, the nightly balance gates (ruling A17 and the targets in the economy check), the calibration procedure for tech costs, policy costs, space components and unit upkeep, AI behaviour acceptance tests, map fairness batch tests, performance tests, the human playtest and art-review checklists (PT-1 to PT-4, AR-1, AR-2, RC) with pass criteria.',
    notScope: 'CI file syntax (the infrastructure work package writes it); per-system test scenarios (each design document holds its own).',
    inputs: ['tech-arch', 'agent-workflow', '_check-economy-pacing', 'ai', 'mapgen', 'player-feedback'] },
]

function writePrompt(doc) {
  return [
    CONTEXT, '', CORE,
    '4. ' + D + '/content-registry.md and ' + D + '/technology.md: the content IDs and tech homes you must use. If you need content that is missing, add it to content-registry.md (append rows to the right table; do not reorganise the file) and list it in newRegistryIds.',
    '5. ' + ARCH + ': the code architecture; skim it and use its names for state slices, commands and events where they exist.',
    '',
    '## Your task: write ' + D + '/' + doc.file + ' (prefix ' + doc.prefix + ')',
    'Title: ' + doc.title + '.',
    'Scope (everything here must be specified completely): ' + doc.scope,
    'Not in this document: ' + doc.notScope + ' Refer to those documents by file name and section; do not restate their rules.',
    'Research to read in full: ' + doc.inputs.map(r).join(', ') + '. Skim other reports in ' + R + ' where your system interacts with theirs.' + (doc.extra ? ' ' + doc.extra : ''),
    '',
    'Requirements:',
    '- Follow the 12 required sections of ' + D + '/README.md and its rule-ID, content-ID and numbers conventions.',
    '- This is a specification for a coding agent, not an essay: every rule exact and testable, every number present, every table complete for all content of the system. Where the research gives options, choose one and say why in Derivation. Where research is silent, decide using Civ VI behaviour and player feedback, and record it.',
    '- Keep player feedback visible: the Purpose section names the complaints the design answers (for example micromanagement, opaque numbers, slog), and the rules reflect them.',
    '- Respect the scale and pacing rulings (A1 to A17). If you find a number that would break the pacing targets, say so in openIssues rather than silently changing a ruling.',
    '- Target length ' + doc.words + ' words; tables over prose.',
    FILE_RULES,
    'Return the structured summary; your return value is data for a script.',
  ].join('\n')
}

function reviewPrompt(doc) {
  return [
    CONTEXT, '', CORE, '',
    '## Your task: review ' + D + '/' + doc.file + ' as the engineer who must implement it',
    'You will implement this system in TypeScript from this document alone, plus the registry (' + D + '/content-registry.md), technology.md and ' + ARCH + '. Read it closely and find everything that would make you stop and ask a question, or implement the wrong thing:',
    '- Missing numbers, formulas, rounding points or data fields; tables that do not cover all content; content IDs that are not in the registry.',
    '- Ambiguous or untestable rules; missing edge cases; contradictions inside the document or with decisions.md, canonical-rulings.md, the registry, technology.md or ARCH.',
    '- Scope violations: systems the decisions cut that have crept back, systems the user chose that are thinned out, rules that belong to another document (per its "Not in this document" boundary: ' + doc.notScope + ').',
    '- Balance or design choices that contradict the research (' + doc.inputs.map(r).join(', ') + ') or the player feedback without a stated reason. Spot-check at least 5 key numbers against the research.',
    '- Missing required sections, too few test scenarios, test scenarios whose numbers do not follow from the rules (recompute them).',
    'Do not edit any file. Report each problem with a concrete fix (exact replacement values where relevant). Severity: blocker = cannot implement correctly; major = likely wrong behaviour or rework; minor = clarity.',
    'Return the structured result; it is data for a script.',
  ].join('\n')
}

function fixPrompt(doc, issues, origin) {
  return [
    CONTEXT, '', CORE, '',
    '## Your task: revise ' + D + '/' + doc.file,
    'A ' + origin + ' found the problems below. Apply every one you agree with by editing the document in place (and content-registry.md if an issue needs new or corrected content IDs: append or correct rows only). For any you reject, give the reason. Keep rule IDs stable: correct a rule in place, or withdraw it and add a new ID, never renumber. Re-verify any test scenario whose numbers your changes affect.',
    'Issues (JSON):',
    JSON.stringify(issues, null, 1),
    FILE_RULES,
    'Return the structured result; it is data for a script.',
  ].join('\n')
}

const docResults = await pipeline(
  DOCS,
  doc => agent(writePrompt(doc), { label: 'write:' + doc.file, phase: 'Write', schema: WRITE_SCHEMA }),
  (w, doc) => agent(reviewPrompt(doc), { label: 'review:' + doc.file, phase: 'Review', schema: ISSUES_SCHEMA }).then(rv => ({ w, rv })),
  (prev, doc) => {
    const issues = ((prev.rv && prev.rv.issues) || []).filter(i => i.severity !== 'minor' || true)
    if (!issues.length) return { w: prev.w, rv: prev.rv, fx: null }
    return agent(fixPrompt(doc, issues, 'reviewer reading it as the implementer'), { label: 'fix:' + doc.file, phase: 'Fix', schema: FIX_SCHEMA })
      .then(fx => ({ w: prev.w, rv: prev.rv, fx }))
  },
)

docResults.forEach(x => {
  if (!x) return
  ;((x.w && x.w.refusedFiles) || []).forEach(f => refused.push(f))
  ;((x.fx && x.fx.refusedFiles) || []).forEach(f => refused.push(f))
})
const missingDocs = DOCS.filter((d, i) => !docResults[i] || !docResults[i].w).map(d => d.file)
if (missingDocs.length) log('Documents whose writer failed: ' + missingDocs.join(', '))
if (refused.length) log(refused.length + ' file(s) were refused by Write and returned for the orchestrator to save')

// ---------------------------------------------------------------- Consistency
phase('Consistency')
const ALLDOCS = ['content-registry.md', 'technology.md'].concat(DOCS.map(d => d.file))
const docList = ALLDOCS.map(f => '- ' + D + '/' + f).join('\n') + '\n- ' + ARCH

const LENSES = [
  { key: 'registry', job: 'Content-ID conformance. Write and run a script (in ' + R + '/_work/spec/consistency/) that extracts every `category.name` content ID used in every design document and in architecture.md, and compares them with content-registry.md. Report: IDs used but not registered; registered IDs that no owning document specifies (units must appear in units-combat.md or civilizations.md, buildings, districts and wonders in districts-buildings-wonders.md, and so on); display-name mismatches; unlock tech disagreements between the registry, technology.md and the owning document; content whose era disagrees with its unlocking tech\'s era.' },
  { key: 'economy', job: 'Economy and pacing consistency across technology.md, tiles-improvements.md, cities.md, districts-buildings-wonders.md, culture-policies.md, religion.md, great-people.md, trade.md, eras-ages.md and victory-flow.md. Every shared number must agree (yields, costs, formulas, thresholds, constants with the same meaning). Then check pacing: the economy check\'s simulation model is at ' + R + '/_work/checks/scripts/pacesim.py with its inputs and results in ' + R + '/_work/checks/ (final_params.json, final_tables.md). Re-run it with the values the documents actually specify where they differ from its parameters, and report any pacing target in canonical ruling A17 that the documents now break, with the corrected value.' },
  { key: 'military', job: 'Military, world and AI consistency across units-combat.md, world.md, map.md, ai.md, civilizations.md, diplomacy.md, city-states.md, loyalty.md and victory-flow.md. Check: unique units and buildings follow the general unit and building rules; the AI uses only rules that exist and uses them with the right numbers (combat formula, strength metric, siege rules, embarkation, loyalty, war gates, peace terms); barbarian rules agree between world.md, units-combat.md and ai.md; map counts agree with world.md, city-states.md and the rulings; domination and elimination agree between victory-flow.md, diplomacy.md and ai.md; every AI coverage item in canonical rulings section C is present in ai.md.' },
  { key: 'architecture', job: 'Architecture conformance. For every system document, check that architecture.md\'s GameState has fields for all the state the rules need; that every player or AI action has a Command and every notifiable change has an Event; that processRound\'s order includes every per-turn rule in every document and in an order the rules\' dependencies allow (for example growth after food, loyalty after era score); that determinism rules are respected (no floating-point randomness, integer tenths, rounding points stated); that save data covers everything. Report gaps against architecture.md and against the documents.' },
  { key: 'surfaces', job: 'Player and AI surface coverage. For every decision a player can make and every number a player needs in every rule document, check that ui-ux.md gives it a screen, control or tooltip (with a Breakdown where a number is shown), that art-audio.md gives it the art and sounds it needs, that ai.md has the matching AI decision, and that testing-balance.md or the document\'s own scenarios test it. Also check the notification and turn-summary catalogue in ui-ux.md against the Events in architecture.md.' },
  { key: 'decisions', job: 'Compliance with the user\'s decisions and the player feedback. Check every row of decisions.md and every planner default against the documents: nothing chosen is missing or thinned to a token, nothing cut has returned, and the "polished" scope has animation, audio, onboarding and tuning support. Check the anti-slog ruling B12 and the top player-feedback rules in ' + r('player-feedback') + ' section 3.1 (opaque numbers, micromanagement, AI turn time, surprise endings, early-game pacing) are implemented by concrete rules somewhere. Also look for any document that is clearly thinner or vaguer than the others and list what it lacks.' },
]

const lensResults = await parallel(LENSES.map(l => () => agent([
  CONTEXT, '', CORE, '',
  '## Documents',
  docList, '',
  '## Your task: cross-document check, lens "' + l.key + '"',
  l.job, '',
  'Do not edit any file. For every problem name the one file that must change (if two documents conflict, pick the one that should yield, using the precedence in canonical-rulings.md and each document\'s ownership boundaries from docs/design/README.md) and give the concrete fix. Report at most 60 issues, most important first; merge duplicates.',
  'Return the structured result; it is data for a script.',
].join('\n'), { label: 'lens:' + l.key, phase: 'Consistency', schema: ISSUES_SCHEMA })))

const byFile = {}
lensResults.forEach((lr, i) => {
  if (!lr) { log('Lens failed: ' + LENSES[i].key); return }
  lr.issues.forEach(is => {
    const f = (is.file || '').split('/').pop()
    if (!byFile[f]) byFile[f] = []
    byFile[f].push(Object.assign({ lens: LENSES[i].key }, is))
  })
})
const files = Object.keys(byFile)
log('Consistency issues by file: ' + files.map(f => f + ' ' + byFile[f].length).join(', '))

phase('Reconcile')
const docByFile = {}
DOCS.forEach(d => { docByFile[d.file] = d })
const reconcile = await parallel(files.map(f => () => {
  let target
  if (f === 'architecture.md') target = ARCH
  else target = D + '/' + f
  const fake = docByFile[f] || { file: f }
  const prompt = [
    CONTEXT, '', CORE, '',
    '## Your task: revise ' + target,
    'Cross-document consistency checkers found the problems below in this file. Apply every one you agree with by editing ' + target + ' in place. Do not edit other files except content-registry.md rows when an issue requires it. For any you reject, give the reason (for example: the other document should change instead). Keep rule IDs stable. Re-verify test scenarios your changes affect.',
    'Issues (JSON):',
    JSON.stringify(byFile[f], null, 1),
    FILE_RULES,
    'Return the structured result; it is data for a script.',
  ].join('\n')
  return agent(prompt, { label: 'reconcile:' + f, phase: 'Reconcile', schema: FIX_SCHEMA }).then(x => ({ file: f, result: x }))
}))
reconcile.filter(Boolean).forEach(x => ((x.result && x.result.refusedFiles) || []).forEach(f => refused.push(f)))

return {
  spine: spine,
  spineCheck: spineCheck,
  docs: DOCS.map((d, i) => {
    const x = docResults[i]
    return {
      file: d.file,
      summary: x && x.w ? x.w.summary : null,
      writerOpen: x && x.w ? x.w.openIssues : null,
      newRegistryIds: x && x.w ? x.w.newRegistryIds : null,
      reviewVerdict: x && x.rv ? x.rv.verdict : null,
      reviewIssueCount: x && x.rv ? x.rv.issues.length : null,
      fixRejected: x && x.fx ? x.fx.rejected : null,
      fixOpen: x && x.fx ? x.fx.openIssues : null,
    }
  }),
  lenses: lensResults.map((lr, i) => ({ lens: LENSES[i].key, verdict: lr ? lr.verdict : null, count: lr ? lr.issues.length : null })),
  reconcile: reconcile.filter(Boolean).map(x => ({ file: x.file, applied: x.result && x.result.applied, rejected: x.result && x.result.rejected, open: x.result && x.result.openIssues })),
  refused: refused.map(f => ({ path: f.path, length: f.content.length })),
  refusedContent: refused,
}
