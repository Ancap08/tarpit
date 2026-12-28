import './preview.css';
import { cellKey, TICKS_PER_SECOND } from '../../sim';
import {
  BEAT_TICKS, bonfireChoices, canLightFuse, chooseBonfire, createBonfire, gaps, lightFuse,
  startBonfireWave, tickBonfire, wheels, type BonfireChoice,
} from '../../sim/bonfire';
import { boardPaint } from '../boardPaint';
import { chapterSession } from '../chapterSession';
import { GameClock } from '../loop';
import { BONFIRE_TEXT as text, CHAPTER_TEXT, MARKET_TEXT as ui } from '../names';
import { prepareBoard, type ShotHistory } from './board';
import { fairChart } from './chart';
import { KING_SPLASH_SECONDS } from './kingPortrait';
import { FairSound, wheelSound } from './sound';

const el = (id: string) => document.getElementById(id)!;
const button = (id: string) => el(id) as HTMLButtonElement;
const action = button('action');
const mute = button('mute');
const speed = button('speed');
const pause = button('pause');
const resume = button('resume');
const restart = button('restart');
const browse = button('browse');
const levels = button('levels');
const repeat = button('repeat');
const canvas = document.querySelector('canvas')!;
const status = el('status');
const hint = el('hint');
const beats = el('beats');
const plan = el('plan');
const portrait = matchMedia('(orientation: portrait)');
const levelCount = text.chapters.length;
const session = chapterSession('bonfire');
const mapLabel = session ? CHAPTER_TEXT.map : ui.browse;

el('wave-label').textContent = ui.wave;
el('life-label').textContent = ui.lives;
action.querySelector('span')!.textContent = ui.loading;
resume.textContent = ui.resume;
restart.textContent = ui.restart;
levels.textContent = session ? CHAPTER_TEXT.map : ui.levels;
plan.setAttribute('aria-label', text.pick);
pause.setAttribute('aria-label', ui.pause);
speed.setAttribute('aria-label', ui.toggleSpeed);
browse.title = mapLabel;
browse.setAttribute('aria-label', mapLabel);
if (session) {
  browse.removeAttribute('aria-haspopup');
  browse.disabled = false;
  browse.onclick = () => session.map();
  el('act').dataset.chapter = '';
}
repeat.title = ui.again;
repeat.setAttribute('aria-label', ui.again);

function choiceLabel(c: BonfireChoice) {
  if (portrait.matches && (c === 'upper' || c === 'lower')) return text.choice[c === 'upper' ? 'left' : 'right'];
  return text.choice[c];
}

function play(draw: Awaited<ReturnType<typeof prepareBoard>>) {
  const clock = new GameClock();
  const sound = new FairSound();
  sound.muted = session?.muted ?? false;
  const wins = new Set<number>();
  const shots: ShotHistory = new Map();
  const first = /^#B(10|[1-9])$/i.exec(location.hash);
  let state = createBonfire(session?.board ?? (first ? Number(first[1]) : 1));
  let rate = session?.speed ?? 1;
  let award: number | undefined;
  let litTick = -1;
  let after = 0;
  const paint = boardPaint();
  let previous = performance.now();
  let adjusted = false;
  let splashed = false;
  let returnPaused = false;
  const finished = () => state.phase === 'won' || state.phase === 'lost';
  const chart = session ? undefined : fairChart(id => {
    if (id && (id !== state.bonfireId || finished())) return begin(id);
    clock.paused = returnPaused || (document.hidden && state.phase === 'wave');
    update();
  });

  function showChart() {
    returnPaused = clock.paused;
    clock.paused = true;
    sound.hush();
    if (session) session.map();
    else chart?.show(state, wins);
  }

  function controls() {
    const id = state.bonfireId;
    const chapter = text.chapters[id - 1];
    document.title = chapter.title;
    el('act').textContent = session ? CHAPTER_TEXT.level(session.id) : text.act(id);
    document.querySelector('h1')!.textContent = chapter.title;
    document.querySelector<HTMLElement>('.title')!.dataset.wide = String(chapter.title.length > 14);
    canvas.setAttribute('aria-label', chapter.opening + ' ' + chapter.hint);
    beats.replaceChildren(...wheels(state).map(() => document.createElement('i')));
    plan.replaceChildren();
    for (const c of bonfireChoices(state)) {
      const b = document.createElement('button');
      b.id = c;
      b.textContent = choiceLabel(c);
      b.onclick = () => {
        if (!chooseBonfire(state, c)) return;
        adjusted = true;
        sound.unlock();
        sound.choose();
        update();
      };
      plan.append(b);
    }
    update();
  }

  function update() {
    const { phase, wave, lives, fuse, crowns, bonfireId: id } = state;
    const chapter = text.chapters[id - 1];
    const { hits, crown } = fuse;
    const n = hits.length;
    const setup = phase === 'setup';
    const done = finished();
    const ready = canLightFuse(state);
    const burning = phase === 'wave' && fuse.remainingTicks > 0;
    const won = phase === 'won';
    const finale = id === levelCount;
    const count = state.fixedWaves.length;
    const total = beats.childElementCount;
    if (won) {
      if (session) award ??= session.win(lives, crowns, count);
      else wins.add(id);
    }
    el('lives').textContent = String(lives);
    el('wave').textContent = ui.counter(wave + Number(setup), count);
    speed.textContent = ui.speed(rate);
    speed.setAttribute('aria-pressed', String(rate === 2));
    mute.setAttribute('aria-pressed', String(sound.muted));
    mute.title = sound.muted ? text.unmute : text.mute;
    mute.setAttribute('aria-label', mute.title);
    pause.disabled = speed.disabled = done || clock.paused;
    mute.disabled = browse.disabled = clock.paused;
    pause.hidden = won;
    repeat.hidden = !won;
    el('curtain').hidden = !clock.paused;
    el('round').textContent = text.score(crowns, count);
    el('summary').textContent = ui.paused;
    el('message').textContent = chapter.opening + ' ' + chapter.hint;
    plan.hidden = !setup || !plan.childElementCount;
    plan.inert = clock.paused;
    beats.hidden = !plan.hidden;
    for (const b of plan.children) b.setAttribute('aria-pressed', String(b.id === state.choice));

    const mode = won ? 'next' : done ? 'again' : setup ? 'start' : ready ? 'ready' : burning ? 'burning' : 'spent';
    action.disabled = clock.paused || !(done || setup || ready);
    action.dataset.mode = mode;
    const nextLabel = session ? (session.hasNext ? CHAPTER_TEXT.next : CHAPTER_TEXT.map) : finale ? ui.levels : ui.next;
    action.querySelector('span')!.textContent = won ? nextLabel :
      done ? ui.again : setup ? ui.start : ready ? text.light :
        burning ? text.next(n + 1) : crown ? (finale ? text.splash : text.split) : text.spent;
    for (const [i, lamp] of Array.from(beats.children).entries()) {
      lamp.setAttribute('data-result', i < n ? hits[i] ? 'hit' : 'miss' : burning && i === n ? 'next' : '');
      lamp.textContent = i < n ? '' : String(i + 1);
    }

    const report = crown ? text.chain(hits.reduce((a, b) => a + b, 0)) : text.tally(hits.filter(Boolean).length, total);
    if (done) {
      const ending = finale ? text.finale : crowns === count ? (count === 2 ? text.two : text.perfect) : text.end;
      status.textContent = award !== undefined ? ending + ui.separator + CHAPTER_TEXT.award(award) : won ? ending : text.loss;
      hint.textContent = won ? chapter.reply : id === 3 ? text.retry : chapter.cue[wave - 1];
    } else if (setup && (id === 8 || id === 9)) {
      // The two streets rotate with the board. Preview the heavy group before the player commits.
      const group = state.fixedWaves[wave].groups[0];
      const lane = choiceLabel(group.road === 'lower' ? 'lower' : 'upper');
      status.textContent = text.lane(lane, ui.enemies(group.count, group.type));
      hint.textContent = wave === 0 ? (id === 8 ? chapter.hint : text.crownTip) : chapter.plan[wave];
    } else if (setup) {
      status.textContent = wave === 0 ? chapter.opening : report;
      hint.textContent = wave === 0 ? chapter.hint : chapter.plan[wave];
    } else if (ready) {
      status.textContent = chapter.plan[wave - 1];
      hint.textContent = chapter.cue[wave - 1];
    } else if (burning) {
      status.textContent = text.burst(n, hits[n - 1]);
      hint.textContent = gaps(state)[n - 1] > BEAT_TICKS ? text.double : text.watch(n + 1);
    } else {
      status.textContent = crown && finale ? text.tub : report;
      hint.textContent = text.guard;
    }
  }

  function toggle() {
    if (finished() || chart?.open) return;
    clock.paused = !clock.paused;
    if (clock.paused) sound.hush();
    else sound.unlock();
    update();
    if (clock.paused) resume.focus({ preventScroll: true });
    else if (!action.disabled) action.focus({ preventScroll: true });
  }

  function clearEffects() {
    shots.clear();
    adjusted = splashed = false;
    litTick = -1;
    after = 0;
  }
  function begin(id: number) {
    sound.hush();
    state = createBonfire(id);
    award = undefined;
    clearEffects();
    clock.paused = false;
    clock.accMs = clock.nowMs = 0;
    controls();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
  function strike() {
    const { hits, crown, remainingTicks } = state.fuse;
    const index = hits.length - 1;
    sound.play(wheelSound(index, hits[index] > 0, crown, rate, remainingTicks > 0));
    if (state.bonfireId === 7 && state.events.some(e => e.kind === 'feathered')) sound.feathers();
  }

  pause.onclick = resume.onclick = toggle;
  restart.onclick = repeat.onclick = () => begin(state.bonfireId);
  browse.onclick = levels.onclick = showChart;
  speed.onclick = () => {
    rate = rate === 1 ? 2 : 1;
    session?.setSpeed(rate);
    update();
  };
  mute.onclick = () => {
    sound.muted = !sound.muted;
    session?.setMuted(sound.muted);
    if (sound.muted) sound.hush();
    else sound.unlock();
    update();
  };
  action.onclick = () => {
    sound.unlock();
    if (state.phase === 'won') {
      if (!session) return state.bonfireId === levelCount ? showChart() : begin(state.bonfireId + 1);
      if (!session.hasNext) return showChart();
      sound.hush();
      return session.next();
    }
    if (state.phase === 'lost') return begin(state.bonfireId);
    if (state.phase === 'setup') {
      if (!startBonfireWave(state)) return;
      clearEffects();
      sound.start();
    } else if (lightFuse(state)) {
      litTick = state.tick;
      strike();
    }
    update();
  };
  portrait.addEventListener('change', () => {
    for (const c of bonfireChoices(state)) button(c).textContent = choiceLabel(c);
    if (!chart?.open) update();
  });
  document.addEventListener('keydown', e => {
    if (chart?.open) return;
    if (e.repeat) {
      if (e.code === 'Space' || e.key === 'Enter') e.preventDefault();
      return;
    }
    if (e.key === 'Escape') toggle();
    if (session && !e.ctrlKey && !e.metaKey && !e.altKey && e.code === 'KeyM') mute.click();
    if (e.code === 'Space' && !clock.paused && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      action.click();
    }
  });
  function leave() {
    if (chart?.open) return;
    if (state.phase === 'wave' && !clock.paused) toggle();
    else sound.hush();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); });
  window.addEventListener('pagehide', leave);

  function frame(now: number) {
    const ticks = clock.frame(now - previous, rate);
    previous = now;
    const { phase, lives } = state;
    const count = state.fuse.hits.length;
    for (let i = 0; i < ticks && state.phase === 'wave'; i++) {
      const before = state.fuse.hits.length;
      tickBonfire(state);
      if (state.fuse.hits.length > before) strike();
      if (state.fuse.remainingTicks === BEAT_TICKS && state.bonfireId === 5 && before === 2) sound.loop();
      for (const shot of state.shots) {
        shots.set(cellKey(shot.cell), { at: state.tick, data: shot });
        sound.shot(shot.tower === 'tarpit');
      }
    }
    if (lives > state.lives) sound.exit();
    if (state.phase !== phase || lives !== state.lives || count !== state.fuse.hits.length) update();
    const burning = state.fuse.remainingTicks;
    if (burning && ticks) {
      const interval = gaps(state)[state.fuse.hits.length - 1];
      action.style.setProperty('--progress', String(1 - burning / interval));
    }
    // Finish the last shower of sparks even if it cleared the whole road.
    if (phase !== 'wave') after += clock.deltaMs / 1000;
    const age = litTick < 0 ? -1 : (state.tick - litTick) / TICKS_PER_SECOND + after;
    if (state.bonfireId === 10 && state.fuse.crown && !splashed &&
        age >= 2 * BEAT_TICKS / TICKS_PER_SECOND + KING_SPLASH_SECONDS) {
      splashed = true;
      if (!adjusted) sound.splash();
    }
    const planning = state.phase === 'setup' && (adjusted || (plan.childElementCount > 0 && after > 1.8));
    paint(() => { if (!chart?.open) draw(state, clock.nowMs / 1000, age, after, shots, planning); });
    requestAnimationFrame(frame);
  }
  controls();
  requestAnimationFrame(frame);
}

prepareBoard(canvas).then(play).catch(error => {
  console.error(error);
  status.textContent = text.failed;
});
