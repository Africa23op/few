import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SENSORY_CONFIG,
  HORDE_PRESETS,
  computeHardcoreRecommendedHordeSize,
  computeHordeMetrics,
  generateHordeMobsJson,
  generateInGameCommands,
  generateMainConfigSnippet,
  isSensoryHierarchyValid,
  normalizeSensoryHierarchy,
} from './hordeBuilderModel';
import {
  BLOCK_HEIGHT,
  BLOCK_WIDTH,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  INITIAL_FLOW_STATE,
  addFlowConnection,
  buildSpecFromFlow,
  computeBezierEdge,
  createFlowBlock,
  deleteFlowBlock,
  moveFlowBlock,
  removeFlowConnection,
  updateFlowBlock,
} from './flowConstructorModel';

test('hordeBuilderModel generates valid Undead Nights variant-2 config JSON and sensory snippet', () => {
  const preset = HORDE_PRESETS[0].config;
  const parsed = JSON.parse(generateHordeMobsJson(preset));
  assert.equal(parsed.configVariant, 2);
  assert.equal(parsed.internalConfigVersion, 1);
  assert.equal(parsed.defaultHordeId, 1);
  assert.equal(parsed.hordes[0].hordeName, preset.hordeName);
  assert.equal(parsed.hordes[0].horde1.length, 3);
  assert.equal(parsed.hordes[0].horde1[2].extraSpawnInfo, 'tnt:3');

  const mainSnippet = JSON.parse(generateMainConfigSnippet(preset));
  assert.deepEqual(mainSnippet.sensoryAwareness.priorityOrder, [
    'LIGHT',
    'BLOOD_SCENT',
    'SOUND',
    'PLAYER',
  ]);
  assert.equal(mainSnippet.sensoryAwareness.lightDetectionRange, DEFAULT_SENSORY_CONFIG.lightDetectionRange);

  const commands = generateInGameCommands(preset);
  assert.ok(commands.includes('/undeadnights spawn_horde'));
});

test('sensory hierarchy validator and normalizer enforce Light > Blood > Sound > Player', () => {
  assert.equal(isSensoryHierarchyValid(DEFAULT_SENSORY_CONFIG), true);

  const broken = {
    ...DEFAULT_SENSORY_CONFIG,
    lightDetectionRange: 20,
    bloodScentRange: 30,
    soundDetectionRange: 25,
    playerSightRange: 28,
  };
  assert.equal(isSensoryHierarchyValid(broken), false);

  const fixed = normalizeSensoryHierarchy(broken);
  assert.equal(isSensoryHierarchyValid(fixed), true);
  assert.ok(fixed.lightDetectionRange > fixed.bloodScentRange);
  assert.ok(fixed.bloodScentRange > fixed.soundDetectionRange);
  assert.ok(fixed.soundDetectionRange > fixed.playerSightRange);
});

test('hardcore multiplayer horde scaling grows with diminishing returns and obeys cap', () => {
  const soloDay1 = computeHardcoreRecommendedHordeSize(1, 1, 75);
  const trioDay1 = computeHardcoreRecommendedHordeSize(3, 1, 75);
  const squadDay5 = computeHardcoreRecommendedHordeSize(4, 5, 75);
  const capped = computeHardcoreRecommendedHordeSize(8, 10, 40);

  assert.equal(soloDay1, 18);
  assert.ok(trioDay1 > soloDay1);
  assert.ok(squadDay5 > trioDay1);
  assert.equal(capped, 40);
});

test('computeHordeMetrics flags cave-spawning, high spawn cap, and invalid sensory warnings', () => {
  const risky = {
    ...HORDE_PRESETS[0].config,
    hordeWavesCanSpawnInCaves: true,
    hordeMobsSpawnCap: 90,
    sensory: {
      ...DEFAULT_SENSORY_CONFIG,
      lightDetectionRange: 10,
    },
  };
  const metrics = computeHordeMetrics(risky);
  assert.equal(metrics.sensoryHierarchyValid, false);
  assert.equal(metrics.riskWarnings.length, 3);
});

test('flowConstructorModel creates, moves, edits, connects, and removes blocks and arrows', () => {
  const created = createFlowBlock(INITIAL_FLOW_STATE.blocks, {
    title: 'Блок 4 · Босс',
    wantText: 'Спавн босса-некроманта',
    nextText: 'Падает редкий меч',
    x: 9999,
    y: -50,
  });

  assert.ok(created.x <= CANVAS_WIDTH - BLOCK_WIDTH - 16);
  assert.ok(created.y >= 16);

  const blocksWithNew = [...INITIAL_FLOW_STATE.blocks, created];
  const moved = moveFlowBlock(blocksWithNew, created.id, 500, 300);
  const movedBlock = moved.find((b) => b.id === created.id);
  assert.equal(movedBlock?.x, 500);
  assert.equal(movedBlock?.y, 300);
  assert.ok(movedBlock && movedBlock.y <= CANVAS_HEIGHT - BLOCK_HEIGHT - 16);

  const edited = updateFlowBlock(moved, created.id, { wantText: 'Обновлённое желание' });
  assert.equal(edited.find((b) => b.id === created.id)?.wantText, 'Обновлённое желание');

  // Prevents self-loop and duplicates
  const selfLoop = addFlowConnection(INITIAL_FLOW_STATE.connections, created.id, created.id);
  assert.equal(selfLoop.length, 2);

  const connected = addFlowConnection(selfLoop, 'block-3', created.id);
  assert.equal(connected.length, 3);

  const dupConnected = addFlowConnection(connected, 'block-3', created.id);
  assert.equal(dupConnected.length, 3);

  const edge = computeBezierEdge(edited[2], edited[3]);
  assert.ok(edge.path.startsWith('M '));
  assert.ok(Number.isFinite(edge.midX) && Number.isFinite(edge.midY));

  const spec = buildSpecFromFlow({ blocks: edited, connections: connected });
  assert.ok(spec.includes('Обновлённое желание'));
  assert.ok(spec.includes('Стрелки дальше -> Блок 4 · Босс'));

  const withoutArrow = removeFlowConnection(connected, connected[2].id);
  assert.equal(withoutArrow.length, 2);

  const cleaned = deleteFlowBlock({ blocks: edited, connections: connected }, created.id);
  assert.equal(cleaned.blocks.length, 3);
  assert.equal(cleaned.connections.length, 2);
});
