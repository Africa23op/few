import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_STAGES,
  computeOverallStats,
  computeStageStatus,
  flattenActions,
  toggleMiniStep,
} from './progressModel';

test('initial stages reflect 7 done stages and 1 in_progress stage after jar build', () => {
  const stats = computeOverallStats(INITIAL_STAGES);
  assert.equal(stats.totalStages, 8);
  assert.equal(stats.completedStages, 7);
  assert.equal(stats.pendingStages, 0);
  assert.equal(stats.inProgressStages, 1);
  assert.equal(stats.totalMiniSteps, 24);
  assert.equal(stats.completedMiniSteps, 22);
});

test('toggling v-1 back to pending marks Stage 8 as pending', () => {
  const updated = toggleMiniStep(INITIAL_STAGES, 'stage-verify', 'v-1');
  const targetStage = updated.find((s) => s.id === 'stage-verify');
  assert.ok(targetStage);
  assert.equal(computeStageStatus(targetStage), 'pending');
});

test('completing remaining mini-steps in Stage 8 marks all 8 stages as done', () => {
  let current = INITIAL_STAGES;
  current = toggleMiniStep(current, 'stage-verify', 'v-2');
  current = toggleMiniStep(current, 'stage-verify', 'v-3');
  const targetStage = current.find((s) => s.id === 'stage-verify');
  assert.ok(targetStage);
  assert.equal(computeStageStatus(targetStage), 'done');
  const stats = computeOverallStats(current);
  assert.equal(stats.completedStages, 8);
  assert.equal(stats.inProgressStages, 0);
  assert.equal(stats.pendingStages, 0);
  assert.equal(stats.percentComplete, 100);
});

test('flattenActions filters pending items and deliverables exist for stages 4-8', () => {
  const pendingOnly = flattenActions(INITIAL_STAGES, 'pending', '');
  assert.equal(pendingOnly.length, 2);
  assert.ok(pendingOnly.every((item) => !item.done && item.stageId === 'stage-verify'));

  const doneSearch = flattenActions(INITIAL_STAGES, 'done', 'Lithium');
  assert.equal(doneSearch.length, 2);

  for (const stageId of ['stage-config', 'stage-ai-patches', 'stage-spawn-async', 'stage-mods-adapt', 'stage-verify']) {
    const stage = INITIAL_STAGES.find((s) => s.id === stageId);
    assert.ok(stage && stage.deliverables && stage.deliverables.length > 0);
  }
});
