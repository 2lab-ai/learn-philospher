#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { act as informedAct } from '../agents/informed.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadHeadlessKernel() {
  const ctx = vm.createContext({ window: {} });
  vm.runInContext(readFileSync(path.join(ROOT, 'game/ga-kernel.js'), 'utf8'), ctx);
  vm.runInContext(readFileSync(path.join(ROOT, 'game/rules.js'), 'utf8'), ctx);
  const k = ctx.window.GAKernel(ctx.window.GAME_RULES);
  return { k, rules: ctx.window.GAME_RULES };
}

// 1. Test informed baseline wins 100% across all seeds & difficulties
for (const seed of [1, 42, 1001, 400001, 700001]) {
  const { k } = loadHeadlessKernel();
  k.api.reset(seed);
  const seenEras = new Set([k.api.state().era]);
  let steps = 0;
  while (k.api.status() === 'playing' && steps < 80) {
    const obs = k.def.env.observe(k.S);
    const legal = k.api.legalActions();
    const move = informedAct({ observation: obs, legal });
    assert.ok(k.api.step(move), `step failed: ${move}`);
    seenEras.add(k.api.state().era);
    steps += 1;
  }
  assert.equal(k.api.status(), 'won', `informed agent failed on seed ${seed}`);
  assert.equal(k.api.state().rule_violations, 0);
  assert.equal(k.api.state().evolved_count, 5);
  assert.deepEqual([...seenEras], ['2bit-mono', '8bit-bw', '8bit-color', '16bit-scumm', 'svga-painterly', '3d-webgl']);
}

// 2. Test random agent loses significantly (learning / rule-fidelity gap!)
let randomWins = 0;
const TRIALS = 40;
for (let i = 0; i < TRIALS; i += 1) {
  const { k } = loadHeadlessKernel();
  k.api.reset(400100 + i);
  let rng = (12345 + i * 7919) >>> 0;
  let steps = 0;
  while (k.api.status() === 'playing' && steps < 80) {
    const legal = k.api.legalActions();
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    const pick = legal[rng % legal.length];
    k.api.step(pick.id);
    steps += 1;
  }
  if (k.api.status() === 'won') randomWins += 1;
}
assert.ok(randomWins / TRIALS < 0.2, `expected random win rate < 20%, got ${randomWins}/${TRIALS}`);

// 3. Test counterfactual leak-check (changing hidden future variant leaves current observation identical)
{
  const { k, rules } = loadHeadlessKernel();
  k.api.reset(42);
  const obs1 = rules.env.observe(k.S);
  const alts = rules.env.counterfactual(k.S);
  assert.ok(alts.length >= 1);
  const obs2 = rules.env.observe(alts[0]);
  assert.deepEqual(obs1, obs2, 'counterfactual leaked hidden future variant into observe()');
}

console.log(`PARITY & POLICY CHECK PASS: informed=5/5 won (all 5 eras), random=${randomWins}/${TRIALS} won, counterfactual leak=0`);
