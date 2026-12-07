// Deterministic campaign and endless balance report. Vite loads the
// TypeScript simulation in one module graph so the tables share run caches.
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import type * as Sweeps from '../src/sim/barricadeSweep';
import type * as GuardSweeps from '../src/sim/guardSweep';
import type * as Bots from '../src/sim/bots';
import type * as Game from '../src/sim/game';
import type * as Levels from '../src/sim/levels';
import type * as ActThree from '../src/sim/actThreeLevels';
import type * as Contexts from '../src/sim/campaignContexts';
import type * as Gate from '../src/sim/checkLevel';
import type * as Balance from '../src/sim/balanceRuns';
import type * as Targets from '../src/sim/balanceTargets';
import type * as Maps from '../src/sim/map';
import type * as Boons from '../src/sim/boonBalance';
import type * as Specials from '../src/sim/specials';
import type * as Paths from '../src/sim/pathBalance';
import type * as Progress from '../src/sim/campaignProgress';
import type * as Encounters from '../src/sim/pathEncounter';

const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  configFile: false,
  logLevel: 'error',
  server: { middlewareMode: true, ws: false },
});

try {
  // Free play report through the matrix, excluding npm's launcher banner.
  // Milestone 49 re-locks the path B runs against the original balance windows.
  const expected = '0474f58c24e06d371fab9c9123ba1a8cd72f8bd9bd82fab4b259f7f86239195b';
  const report = createHash('sha256');
  function print(message: string): void {
    const line = message + '\n';
    report.update(line);
    process.stdout.write(line);
  }

  const balance = await server.ssrLoadModule('/src/sim/balanceRuns.ts') as typeof Balance;
  const targets = await server.ssrLoadModule('/src/sim/balanceTargets.ts') as typeof Targets;
  const { MAP_IDS } = await server.ssrLoadModule('/src/sim/map.ts') as typeof Maps;
  const levels = ['easy', 'normal', 'hard'] as const;
  const columns = MAP_IDS.flatMap((map) => levels.map((level) => ({ map, level })));
  const nameWidth = Math.max(...balance.MATRIX_ARCHETYPES.map((name) => name.length));

  print('Balance targets');
  for (const target of targets.TARGETS) {
    const result = target.check();
    print(`${result.ok ? 'ok  ' : 'MISS'}  ${target.id.padEnd(3)} ${(target.map ?? '').padEnd(10)} ${target.label}: ${result.info}`);
    if (!result.ok) process.exitCode = 1;
  }

  const referenceSpecials = ['keg', 'tarBarrel', 'fireArrows'] as const satisfies readonly Specials.SpecialType[];
  print('\nNormal comboBuild with one special omitted (information only)');
  print('map'.padEnd(10) + ['all', ...referenceSpecials.map(type => `without ${type}`)].map(label => label.padStart(18)).join('  '));
  for (const map of MAP_IDS) {
    const all = balance.balanceRun('comboBuild', map, 'normal');
    const singles = referenceSpecials.map(type => targets.comboWithoutSpecialRun(type, map));
    print(map.padEnd(10) + [all, ...singles].map(run => balance.matrixCell(run).padStart(18)).join('  '));
  }

  for (const map of MAP_IDS) {
    print(`\n${map}, Normal: boon matrix (lives, kills, gold)`);
    for (const { picks, run } of targets.boonBalanceRuns(map)) {
      print(`${picks.join(' / ')}  ${balance.matrixCell(run)}, ${run.kills} kills, ${run.gold} gold`);
    }
  }

  const paths = await server.ssrLoadModule('/src/sim/pathBalance.ts') as typeof Paths;
  const rows = paths.PATH_SCENARIOS.map(paths.measurePathScenario);
  print('\nNormal, default rewards and specials: adaptive A/B, then matched A/B/copy');
  for (const row of rows) {
    if (!row.pathValid || !row.copyValid) process.exitCode = 1;
    print(`${row.pathValid && row.copyValid ? '' : 'MISS  purchase control  '}${row.tower} ${row.build}/${row.map}: ${[row.a, row.b, row.matchedA, row.matchedB, row.copy].map(balance.matrixCell).join(' / ')}`);
  }
  for (const s of paths.summarizePathBalance(rows)) {
    const checks = [
      ['P1', s.p1, `A minus B: ${s.ab.join('/')}`],
      ['P2', s.p2, `largest A/B gap: ${s.largestGap}`],
      ['P4', (s.p4.aWin || s.p4.bWin) && (s.p4.aCopy || s.p4.bCopy), `A minus copy: ${s.ac.join('/')}, B minus copy: ${s.bc.join('/')}`],
    ] as const;
    for (const [id, passed, evidence] of checks) {
      print(`${passed ? 'ok' : 'MISS'}  ${id} ${s.tower}: ${evidence}`);
      if (!passed) process.exitCode = 1;
    }
  }

  const encounters = await server.ssrLoadModule('/src/sim/pathEncounter.ts') as typeof Encounters;
  for (const row of encounters.measurePathEncounters()) {
    print(`${row.ok ? 'ok' : 'MISS'}  P3 ${row.tower}: lone Troll ${row.loneMetric} ${row.lone.join('/')}, ten Goblins ${row.packMetric} ${row.pack.join('/')}`);
    if (!row.ok) process.exitCode = 1;
  }

  const boons = await server.ssrLoadModule('/src/sim/boonBalance.ts') as typeof Boons;
  const impact = boons.compareBoonEffects();
  for (const [label, result] of [['N10c', impact.c], ['N10d', impact.d]] as const) {
    print(`${result.ok ? 'ok' : 'MISS'}  ${label}  ${result.info}`);
    if (!result.ok) process.exitCode = 1;
  }
  for (const effect of impact.effects) {
    const best = impact.measurements.filter(({ scenario }) => effect.best.includes(scenario));
    const witness = best.find(({ outcomes }) => outcomes.some(({ boon, actual }) => boon === effect.boon && actual.phase === 'won')) ?? best[0];
    const pairs = effect.changed.map(({ build, map }) => `${build}/${map}`).join(', ');
    if (witness) {
      const { build, map, difficulty, picks } = witness.scenario;
      const scores = witness.outcomes.map(({ boon, actual }) => `${boon} ${actual.lives} lives/${actual.kills} kills`).join(', ');
      print(`${effect.boon}: strict best ${build}/${map}/${difficulty}, picks ${picks.join('/')}: ${scores}; changes ${pairs}`);
    } else {
      print(`${effect.boon}: no strict best; changes ${pairs}`);
    }
  }

  const fight = balance.balanceRun('comboBuild', 'meadow', 'normal').bossFight;
  print('\nMeadow Normal, Grumblemaw (wave-20 ticks)');
  print(fight.map(({ tick, event, hp }) => `${tick}: ${hp === undefined ? event : Math.round(hp) + ' HP'}`).join(' | '));

  print('\nEndless');
  print('archetype      map         level   result  wave  lives  gold');
  for (const name of ['endlessIdle', 'endlessGreedy'] as const) {
    for (const { map, level } of columns) {
      const run = balance.balanceRun(name, map, level);
      print(`${name.padEnd(13)}  ${map.padEnd(10)}  ${level.padEnd(6)}  ${run.phase.padEnd(6)}  ${String(run.wave).padStart(4)}  ${String(run.lives).padStart(5)}  ${String(run.gold).padStart(4)}`);
    }
  }

  for (const map of MAP_IDS) {
    const run = balance.balanceRun('comboBuild', map, 'normal');
    print(`\n${map}, Normal: comboBuild by wave`);
    print('wave  lives  lost  gold before combat  ending gold  ticks  peak');
    for (const wave of run.waves) {
      print([wave.wave, wave.lives, wave.livesLost, wave.goldAfterPurchases, wave.gold, wave.ticks, wave.peak].map((value, i) => String(value).padStart(i === 3 ? 6 : 4)).join('  '));
    }
  }

  print('\nNormal ending gold                  Meadow / Switchback / Riverbend');
  for (const name of ['comboBuild', 'wideBuild', 'hardBuild', 'artilleryBuild', 'burnBuild', 'musketBuild'] as const) {
    print(`${name.padEnd(nameWidth)}  ${MAP_IDS.map((map) => balance.balanceRun(name, map, 'normal').gold).join(' / ')}`);
  }

  print('\nMatrix');
  print(`${''.padEnd(nameWidth)}  ${MAP_IDS.map((map) => map.padEnd(levels.length * 7 - 1)).join(' ')}`);
  print(`${'archetype'.padEnd(nameWidth)}  ${columns.map((column) => column.level.padStart(6)).join(' ')}`);
  for (const name of balance.MATRIX_ARCHETYPES) {
    const cells = columns.map(({ map, level }) => {
      if (!balance.runsOn(name, map)) return '-'.padStart(6);
      const run = balance.balanceRun(name, map, level);
      if (run.refused > 0) {
        console.error(`${name} on ${map} ${level}: ${run.refused} refused actions`);
        process.exitCode = 1;
      }
      return balance.matrixCell(run).padStart(6);
    });
    print(`${name.padEnd(nameWidth)}  ${cells.join(' ')}`);
  }
  const actual = report.digest('hex');
  if (actual !== expected) {
    console.error(`Reference balance report changed: expected SHA-256 ${expected}, got ${actual}`);
    process.exitCode = 1;
  }

  // Report the placement sweep separately so stdout stays byte-identical to main.
  const { sweepBarricades } = await server.ssrLoadModule('/src/sim/barricadeSweep.ts') as typeof Sweeps;
  for (const map of MAP_IDS) {
    for (const level of ['normal', 'hard'] as const) {
      const { best, points, held, hardWinsFromLoss, ok } = sweepBarricades(map, level);
      console.error(`${ok ? 'ok' : 'MISS'}  K3 ${map}/${level}: best at ${best.distance} px, gain ${best.gain}, ${points} points, ${held} permanent holds, ${hardWinsFromLoss} Hard losses turned into wins`);
      if (!ok) process.exitCode = 1;
    }
  }

  const { sweepGuards, sweepGuardsOnly } = await server.ssrLoadModule('/src/sim/guardSweep.ts') as typeof GuardSweeps;
  console.log('\nGuards');
  let improvedMaps = 0;
  for (const map of MAP_IDS) {
    for (const level of ['normal', 'hard'] as const) {
      const { best, points, hardWinsFromLoss, ok } = sweepGuards(map, level);
      console.log(`${ok ? 'ok' : 'MISS'}  G2 ${map}/${level}: best at ${best.distance} px, gain ${best.gain}, ${points} points, ${hardWinsFromLoss} Hard losses turned into wins`);
      if (level === 'normal' && best.gain >= 1) improvedMaps++;
      if (!ok) process.exitCode = 1;
    }
    for (const level of levels) {
      const { campaign, unlock, ok } = sweepGuardsOnly(map, level);
      const loss = ({ latest, survived }: typeof unlock) => survived
        ? `${survived} placements did not lose by wave 8` : `loss by wave ${latest}`;
      console.log(`${ok ? 'ok' : 'MISS'}  G3 ${map}/${level}: wave 1 start ${loss(campaign)}, full-lives wave 6 start ${loss(unlock)}`);
      if (!ok) process.exitCode = 1;
    }
  }
  console.log(`${improvedMaps >= 2 ? 'ok' : 'MISS'}  G2 Normal improved by at least one life on ${improvedMaps} maps`);
  if (improvedMaps < 2) process.exitCode = 1;

  const { botGood, botPerson, botBeginner, preferFeathers, runBot } = await server.ssrLoadModule('/src/sim/bots.ts') as typeof Bots;
  const { createGame, TICKS_PER_SECOND } = await server.ssrLoadModule('/src/sim/game.ts') as typeof Game;
  console.log('\nFree play bots (W lives left, L wave lost)');
  console.log('map         difficulty  botGood  comboBuild  botBeginner  lazyBuild');
  for (const { map, level: difficulty } of columns) {
    const [good, beginner] = [botGood, botBeginner].map(policy => runBot(createGame({ map, difficulty }), policy));
    if (good.refused || beginner.refused) process.exitCode = 1;
    const combo = balance.balanceRun('comboBuild', map, difficulty);
    if (difficulty === 'normal' && good.state.phase !== combo.phase) {
      console.error(`MISS  Normal ${map}: botGood ${good.state.phase}, comboBuild ${combo.phase}`);
      process.exitCode = 1;
    }
    const cells = [good.state, combo,
      beginner.state, balance.balanceRun('lazyBuild', map, difficulty)].map(balance.matrixCell);
    console.log([map.padEnd(10), difficulty.padEnd(10), ...cells.map(cell => cell.padStart(8))].join('  '));
  }

  console.log('\nNormal Free play: Person and comboBuild (lives left)');
  for (const map of MAP_IDS) {
    const person = runBot(createGame({ map, difficulty: 'normal' }), botPerson);
    const combo = balance.balanceRun('comboBuild', map, 'normal');
    console.log(`${map.padEnd(10)}  ${balance.matrixCell(person.state)}  ${balance.matrixCell(combo)}`);
    if (person.refused) process.exitCode = 1;
  }

  const { LEVELS } = await server.ssrLoadModule('/src/sim/levels.ts') as typeof Levels;
  const { checkCampaign } = await server.ssrLoadModule('/src/sim/checkLevel.ts') as typeof Gate;
  const { CAMPAIGN_CONTEXTS } = await server.ssrLoadModule('/src/sim/campaignContexts.ts') as typeof Contexts;
  const firstAct = checkCampaign(LEVELS.slice(0, 10), CAMPAIGN_CONTEXTS.slice(0, 10));
  const minutes = (ticks: number) => (ticks / TICKS_PER_SECOND / 60).toFixed(2);
  const score = (run?: Pick<Gate.LevelScore, 'stars' | 'lives'>) => run ? `${run.stars}/${run.lives}` : '—';
  function printLevel(row: Gate.LevelCheck, index: number, level: (typeof ACT_THREE_LEVELS)[number] = LEVELS[index]): void {
    console.log([level.id, level.waves.length, row.good?.spawned ?? '—', level.startGold, level.hpScale,
      score(row.good), score(row.person), score(row.beginner), score(row.feathers), row.feathers?.featherUse?.pathBTowers ?? '—',
      row.feathers?.featherUse?.barrelCasts ?? '—', row.feathers?.featherUse?.feathered ?? '—', score(row.noSpecials), row.openingCount, row.good ? minutes(row.good.tick) : '—', row.good?.peakAlive ?? '—',
      row.ok ? 'pass' : row.failed.join(',')].join('  '));
  }
  console.log('\nCampaign gate (stars/lives)');
  console.log('id  waves  enemies  gold  HP scale  Good  Person  Beginner  Feathers  path B pits  barrels  enemies feathered  Person(no specials)  wave 1  minutes  peak alive  gate');
  firstAct.levels.forEach((row, index) => printLevel(row, index));
  console.log(`Campaign: ${minutes(firstAct.totalTicks)} minutes. ${firstAct.ok ? 'P1–P2, L1–L8 and R6 pass' : 'MISS ' + firstAct.failed.join(', ')}`);

  const campaign = checkCampaign(LEVELS, CAMPAIGN_CONTEXTS);
  console.log('\nSecond act (stars/lives)');
  campaign.levels.slice(10).forEach((row, index) => printLevel(row, index + 10));
  console.log('Trial order: nominal, HP -2%, HP +2%, gold -10, gold +10. An asterisk marks a T1 star gain.');
  for (const [i, row] of campaign.levels.entries()) {
    const { id, feat } = LEVELS[i];
    const { person, featPerson, featTrials, taxTrials } = row;
    if (!feat || !person || !featPerson || !featTrials || !taxTrials) continue;
    const cost = feat.kind === 'maxTowers' ? `${person.towersBuilt - feat.limit} extra builds`
      : feat.kind === 'noSpecials' ? `${person.lives - featPerson.lives} lives saved` : 'no leaks required';
    const single = [...(row.singleTowerTrials ?? [])].sort((a, b) => b.good.stars - a.good.stars || b.good.lives - a.good.lives)[0];
    const taxes = new Set(taxTrials.map(t => t.tax));
    const bite = [...taxes].map(key => key + ' ' + taxTrials.filter(t => t.tax === key)
      .map(t => `${t.personWithout.lives - t.person.lives}${t.personWithout.stars > t.person.stars ? '*' : ''}`).join('/'));
    const taxed = taxTrials.filter(t => t.tax === taxTrials[0].tax).map(t => t.person.lives);
    console.log(`${id}  F1 ${featTrials.map(t => score(t.good)).join(' ')}  F2 ordinary ${score(person)}, pursuing ${score(featPerson)}` +
      `  F3 ${cost}  V1 ${single?.tower} ${score(single?.good)}  T1 ${bite.join(', ')}  T2 ${taxed.join('/')}`);
  }
  if (campaign.stepUp) {
    const { previousMean, secondMean, handover, largestDrop } = campaign.stepUp;
    console.log(`S1 Person mean ${previousMean.toFixed(2)} to ${secondMean.toFixed(2)}, handover ${handover}, largest drop ${largestDrop} lives.`);
  }
  console.log(`Twenty levels: ${minutes(campaign.totalTicks)} minutes. ${campaign.ok ? 'P1–P2, L1–L8, T1–T3, F1–F3, V1, S1 and R6 pass' : 'MISS ' + campaign.failed.join(', ')}`);
  // Act Three (milestones 66 and 68): the campaign rules over all thirty
  // levels, and the act's step for the person-like player against Act Two.
  // L8's mean drop covers levels 1 to 20 (GATE_LIMITS.meanLivesDropStops).
  const { ACT_THREE_LEVELS } = await server.ssrLoadModule('/src/sim/actThreeLevels.ts') as typeof ActThree;
  const { ACT_THREE_CONTEXTS } = await server.ssrLoadModule('/src/sim/campaignContexts.ts') as typeof Contexts;
  const { GATE_LIMITS } = await server.ssrLoadModule('/src/sim/checkLevel.ts') as typeof Gate;
  console.log('\nThird act (stars/lives)');
  const threeActs = checkCampaign([...LEVELS, ...ACT_THREE_LEVELS], [...CAMPAIGN_CONTEXTS, ...ACT_THREE_CONTEXTS]);
  const actThree = threeActs.levels.slice(LEVELS.length);
  actThree.forEach((row, index) => printLevel(row, index, ACT_THREE_LEVELS[index]));
  const personMean = (rows: readonly Gate.LevelCheck[]) => rows.reduce((sum, row) => sum + (row.person?.lives ?? 0), 0) / rows.length;
  const [actTwoMean, actThreeMean] = [personMean(campaign.levels.slice(10)), personMean(actThree)];
  const actStep = actTwoMean - actThreeMean;
  const actThreeOk = threeActs.ok && actStep >= GATE_LIMITS.actMeanDrop;
  if (threeActs.stepUp) console.log(`S1 over levels 11 to 30: largest drop ${threeActs.stepUp.largestDrop} lives.`);
  console.log(`Thirty levels: ${threeActs.ok ? 'every campaign rule passes' : 'MISS ' + threeActs.failed.join(', ')}. ` +
    `Act Three: Person mean ${actTwoMean.toFixed(2)} in Act Two to ${actThreeMean.toFixed(2)}, a step of ${actStep.toFixed(2)} against ${GATE_LIMITS.actMeanDrop}. ${actThreeOk ? 'The act is harder' : 'MISS'}`);
  if (!actThreeOk) process.exitCode = 1;
  const { levelStars } = await server.ssrLoadModule('/src/sim/campaignProgress.ts') as typeof Progress;
  console.log('\nAct Two barrel controls (stars/lives, barrel casts/newly feathered)');
  console.log('level  Good  Person  Beginner  Good(forced)  Person(forced)  Good(unused)');
  for (const level of LEVELS.slice(10)) {
    const results = [botGood, botPerson, botBeginner, preferFeathers(botGood), preferFeathers(botPerson),
      { ...botGood, leaveBarrelUnused: true }].map(bot => {
      const impact = { casts: 0, feathered: 0 };
      const { state, refused } = runBot(createGame({ level }), bot, undefined, undefined, impact);
      if (refused) process.exitCode = 1;
      return { stars: levelStars(state), lives: Math.max(0, state.lives), ...impact };
    });
    const [good, , , forcedGood, forcedPerson, unused] = results;
    console.log(level.id, results.map(r => `${r.stars}/${r.lives},${r.casts}/${r.feathered}`).join('  '));
    if (level.allowedSpecials.includes('tarBarrel') && good.lives !== 20 &&
      good.stars <= unused.stars && good.lives <= unused.lives) {
      console.error(`MISS C2 level ${level.id}: Good ${score(good)}, unused ${score(unused)}`);
      process.exitCode = 1;
    }
    for (const forced of [forcedGood, forcedPerson]) {
      if (forced.lives > good.lives + 4 || (forced.stars === 3 && good.stars < 3)) {
        console.error(`MISS C6 level ${level.id}: forced ${score(forced)}, Good ${score(good)}`);
        process.exitCode = 1;
      }
    }
  }
  if (!firstAct.ok || !campaign.ok) process.exitCode = 1;
} finally {
  await server.close();
}
