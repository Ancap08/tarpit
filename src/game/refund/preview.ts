import './preview.css';
import { cellKey, projectOntoTrail, TICKS_PER_SECOND } from '../../sim';
import {
  canBarricade, canSendCart, chooseRefund, createRefund, refundChoices, type RefundChoice,
  placeBarricade, sendCart, startRefundWave, tickRefund,
} from '../../sim/refund';
import { boardPaint } from '../boardPaint';
import { chapterSession } from '../chapterSession';
import { GameClock } from '../loop';
import { BONFIRE_TEXT, CHAPTER_TEXT, MARKET_TEXT as ui, REFUND_TEXT as text, SPECIAL_NAMES } from '../names';
import { RECIPES } from '../audio/recipes';
import { FairSound } from '../bonfire/sound';
import { prepareMint, type DeliveryEffects } from './board';
import { mintCue, stamp } from './sound';
import { refundChart } from './chart';
import { REFUND_RECEIPT_SECONDS } from './cast';

const portrait = matchMedia('(orientation: portrait)');
const count = text.chapters.length;
const compact = matchMedia('(orientation:portrait) and (max-height:770px), (orientation:portrait) and (max-width:379px)');
const session = chapterSession('refund');
const actLabel = (id: number) => session ? CHAPTER_TEXT.level(session.id) : text.act(id, compact.matches);
const mapLabel = session ? CHAPTER_TEXT.map : ui.browse;
const el = (id: string) => document.getElementById(id)!;
const button = (id: string) => el(id) as HTMLButtonElement;
const browse = button('browse');
const plan = el('plan');
const repeat = button('repeat');
const action = button('action');
const block = button('block');
const mute = button('mute');
const speed = button('speed');
const pause = button('pause');
const resume = button('resume');
const restart = button('restart');
const canvas = document.querySelector('canvas')!;
const status = el('status');
const hint = el('hint');
const counter = action.querySelector('b')!;
const seconds = (ticks: number) => Math.ceil(ticks / TICKS_PER_SECOND);
const effects = (): DeliveryEffects => ({
  launch: -Infinity, special: -Infinity, theft: -Infinity, arrival: -Infinity, shots: new Map(),
});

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
plan.setAttribute('aria-label', text.pick);
el('wave-label').textContent = text.leg;
el('life-label').textContent = ui.lives;
el('sack-label').textContent = text.cargo;
action.querySelector('span')!.textContent = ui.loading;
block.querySelector('span')!.textContent = SPECIAL_NAMES.barricade;
resume.textContent = ui.resume;
restart.textContent = ui.restart;
el('summary').textContent = ui.paused;
pause.setAttribute('aria-label', ui.pause);
speed.setAttribute('aria-label', ui.toggleSpeed);

function play(draw: Awaited<ReturnType<typeof prepareMint>>) {
  const clock = new GameClock();
  const sound = new FairSound();
  sound.muted = session?.muted ?? false;
  const wins = new Set<number>();
  const first = /^#C(10|[1-9])$/i.exec(location.hash);
  let state = createRefund(session?.board ?? (first ? Number(first[1]) : 1));
  let wasPaused = false;
  const chart = session ? undefined : refundChart(id => {
    if (id && (id !== state.refundId || finished())) return reset(id);
    clock.paused = wasPaused || (document.hidden && state.phase === 'wave');
    update();
  });
  let fx = effects();
  let rate = session?.speed ?? 1;
  let award: number | undefined;
  let tail = 0;
  const paint = boardPaint();
  let previous = performance.now();
  const finished = () => state.phase === 'won' || state.phase === 'lost';

  function showChart() {
    wasPaused = clock.paused;
    clock.paused = true;
    sound.hush();
    if (session) session.map();
    else chart?.show(state, wins);
  }

  function labelRoute(c: RefundChoice) {
    const side = portrait.matches ? c === 'upper' ? 'left' : 'right' : c;
    return BONFIRE_TEXT.choice[side];
  }

  function controls() {
    const { refundId: id, choice } = state;
    const chapter = text.chapters[id - 1];
    document.title = chapter.title;
    el('act').textContent = actLabel(id);
    document.querySelector('h1')!.textContent = chapter.title;
    document.querySelector<HTMLElement>('.title')!.dataset.wide = String(chapter.title.length > 13);
    const guide = id === 3 ? text.guide : (choice ? text.guideFork : '') + text.baseGuide;
    el('message').textContent = guide;
    canvas.setAttribute('aria-label', guide);
    plan.replaceChildren();
    for (const c of refundChoices(state)) {
      const b = document.createElement('button');
      b.id = c;
      b.textContent = labelRoute(c);
      b.onclick = () => {
        if (!chooseRefund(state, c)) return;
        sound.unlock();
        sound.choose();
        update();
      };
      plan.append(b);
    }
    update();
  }

  function advice(): [string, string] {
    const { phase, wave, cart, barricadeTicks, barricadeUsed, enemies, board, refundId: id } = state;
    const chapter = text.chapters[id - 1];
    const last = wave === board.legs.length;
    const longRoad = board.otherSpur && board.towerTypes.length === 3;
    const forkPlan = longRoad ? text.waitLong : text.shortSend;
    if (phase === 'won') {
      const result = id === count ? text.stalls(cart.sacks) : board.sacks === 1 ? text.saved :
        cart.sacks === 3 ? text.perfect : text.win(cart.sacks);
      const heading = award === undefined ? result : result + ui.separator + CHAPTER_TEXT.award(award);
      return [heading, chapter.reply];
    }
    if (phase === 'lost') {
      const retry = id === 3 ? text.retry : last && state.choice ? forkPlan
        : chapter.plan[wave - 1] || chapter.cues[wave - 1];
      return [state.loss === 'theft' ? text.robbed : text.town, retry];
    }
    if (phase === 'setup') {
      const route = longRoad ? text.long : text.short;
      const tip = state.choice && wave === 0 ? route : state.choice && wave === 2 ? forkPlan : chapter.plan[wave];
      return [chapter.setup[wave], tip];
    }
    if (canSendCart(state)) {
      const clear = id === 3 && wave === 2 && state.waveTick > board.bellTicks[1] / 2 &&
        !enemies.some(e => e.type === 'wolf' && e.distance <= board.departureDistances[1]);
      let cue: string = chapter.cues[wave - 1];
      if (last && state.choice) cue = longRoad && barricadeUsed ? text.blocked : forkPlan;
      if (id === 4 && barricadeTicks) cue = text.readyGuards;
      if (clear) cue = text.late;
      if (state.pendingClear && id !== 1) cue = text.quiet;
      return [text.bell(seconds(cart.bellTicks)), cue];
    }
    if (state.tick - fx.theft < 2.5 * TICKS_PER_SECOND) {
      return [text.theft, last ? text.lastTheft : text.theftHint];
    }
    const safe = cart.status === 'safe';
    const late = cart.automatic && state.tick - fx.launch < 2 * TICKS_PER_SECOND;
    const onSpur = cart.travelled > board.departureDistances[wave - 1] - board.forkDistance;
    const heading = late ? text.auto : safe ? (last ? text.home : text.shelter)
      : !last ? text.road : onSpur ? text.crossing : text.spur;
    if (state.pendingClear) return [heading, text.rolling];
    if (barricadeTicks) return [heading, id === 4 ? text.guard : id === 6 ? text.plume : text.stop];
    if (barricadeUsed) return [heading, text.wait];
    if (id === 3 && last && !safe) {
      const fired = Array.from(fx.shots.values()).some(shot => shot.data.tower === 'cannon');
      return [heading, fired ? text.now : text.firstShot];
    }
    if (id === 4) return [heading, text.guardCue];
    if (id === 6) return [heading, text.featherCue];
    if (!board.special) return [heading, safe ? text.wait : id === 1 ? text.dots : id === 5 ? text.air : text.danger];
    if (id === 10 && last && board.specialPoint) {
      const marker = projectOntoTrail(state.map, board.specialPoint).distance;
      const close = enemies.some(e => e.type === 'wolf' && Math.abs(e.distance - marker) < 100);
      return [heading, close ? text.royalRush : text.royalHold];
    }
    if (id === 8 && last && late) return [heading, text.bellBlock];
    if ((id === 8 || id === 10) && wave === 2) return [heading, text.firstBend];
    if (state.choice && (last || (wave === 1 && id === 9 && !longRoad))) {
      return [heading, longRoad ? text.firstBend : text.shortHold];
    }
    if (id !== 3 && !safe) return [heading, text.danger];
    return [heading, safe ? text.protect : text.danger];
  }

  function guide() {
    const [heading, tip] = advice();
    const call = tip === text.royalRush || tip === text.bellBlock || tip === text.now;
    if (block.dataset.call !== String(call)) block.dataset.call = String(call);
    if (heading !== status.textContent) {
      status.textContent = heading;
      status.dataset.stolen = String(heading === text.theft);
    }
    if (tip !== hint.textContent) hint.textContent = tip;
  }

  function update() {
    const { phase, wave, cart, lives, barricadeTicks, board, refundId } = state;
    const won = phase === 'won';
    if (won) {
      if (session) award ??= session.win(lives, cart.sacks, board.sacks);
      else wins.add(refundId);
    }
    const { special } = board;
    const total = board.legs.length;
    const setup = phase === 'setup';
    const leg = wave + Number(setup);
    const ready = canSendCart(state);
    const moving = cart.status === 'moving';
    const done = finished();
    const held = barricadeTicks > 0 && !done;
    el('lives').textContent = String(lives);
    el('wave').textContent = ui.counter(leg, total);
    const sacks = el('sacks');
    sacks.setAttribute('aria-label', text.count(cart.sacks));
    Array.from(sacks.children).forEach((bag, i) => bag.classList.toggle('empty', i >= cart.sacks));
    speed.textContent = ui.speed(rate);
    speed.setAttribute('aria-pressed', String(rate === 2));
    mute.setAttribute('aria-pressed', String(sound.muted));
    mute.title = sound.muted ? BONFIRE_TEXT.unmute : BONFIRE_TEXT.mute;
    mute.setAttribute('aria-label', mute.title);
    pause.disabled = speed.disabled = done || clock.paused;
    pause.hidden = won;
    repeat.hidden = !won;
    mute.disabled = browse.disabled = clock.paused;
    el('curtain').hidden = !clock.paused;
    el('round').textContent = text.summary(leg, total, text.count(cart.sacks));

    plan.hidden = !(setup && !wave && state.choice);
    plan.inert = clock.paused;
    for (const b of plan.children) b.setAttribute('aria-pressed', String(b.id === state.choice));
    block.hidden = !special || !plan.hidden || done;
    block.disabled = clock.paused || !canBarricade(state);
    block.dataset.mode = held ? 'active' : '';
    block.dataset.special = special ?? '';
    const name = special === 'tarBarrel' ? text.feather : special ? SPECIAL_NAMES[special] : '';
    block.querySelector('span')!.textContent = held ? (special === 'tarBarrel' ? text.cloud : text.hold(seconds(barricadeTicks)))
      : !setup && state.barricadeUsed ? text.spent : name;
    action.disabled = clock.paused || !(done || setup || ready);
    action.dataset.mode = won ? 'next' : done ? 'again' : setup ? 'start' : ready ? 'ready' : moving ? 'moving' : 'safe';
    const nextLabel = session ? (session.hasNext ? CHAPTER_TEXT.next : CHAPTER_TEXT.map)
      : refundId === count ? ui.levels : ui.next;
    action.querySelector('span')!.textContent = won ? nextLabel
      : done ? ui.again : setup ? ui.start : ready ? text.send
      : moving ? text.moving : wave === total ? text.delivered : text.safe;
    counter.hidden = !ready;
    counter.textContent = ready ? text.time(seconds(cart.bellTicks)) : '';
    action.dataset.last = String(ready && seconds(cart.bellTicks) <= 3);
    guide();
  }

  function toggle() {
    if (finished() || chart?.open) return;
    clock.paused = !clock.paused;
    if (clock.paused) sound.hush();
    else sound.unlock();
    update();
    if (clock.paused) resume.focus({ preventScroll: true });
    else (action.disabled ? pause : action).focus({ preventScroll: true });
  }

  function reset(id = state.refundId) {
    sound.hush();
    const previousChoice = state.refundId === id ? state.choice : null;
    state = createRefund(id);
    award = undefined;
    if (previousChoice) chooseRefund(state, previousChoice);
    fx = effects();
    clock.paused = false;
    clock.accMs = clock.nowMs = tail = 0;
    controls();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  pause.onclick = resume.onclick = toggle;
  restart.onclick = repeat.onclick = () => reset();
  browse.onclick = showChart;
  if (session) {
    const levels = document.createElement('button');
    levels.id = 'levels';
    levels.textContent = CHAPTER_TEXT.map;
    levels.onclick = showChart;
    el('commands').after(levels);
  }
  compact.addEventListener('change', () => { el('act').textContent = actLabel(state.refundId); });
  portrait.addEventListener('change', () => {
    for (const c of refundChoices(state)) button(c).textContent = labelRoute(c);
  });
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
  function dispatch() {
    fx.launch = state.tick;
    sound.play(mintCue('send'));
  }
  block.onclick = () => {
    const special = state.board.special;
    if (!special || !placeBarricade(state)) return;
    fx.special = state.tick;
    sound.unlock();
    sound.play(RECIPES[`special.${special}`]);
    if (special === 'tarBarrel' && state.enemies.some(e => e.runTicksLeft)) sound.feathers();
    update();
  };
  action.onclick = () => {
    if (state.phase === 'won') {
      if (!session) return state.refundId === count ? showChart() : reset(state.refundId + 1);
      if (!session.hasNext) return showChart();
      sound.hush();
      return session.next();
    }
    if (state.phase === 'lost') return reset();
    sound.unlock();
    if (state.phase === 'setup') {
      if (!startRefundWave(state)) return;
      fx = effects();
      clock.accMs = tail = 0;
      sound.start();
    } else if (sendCart(state)) dispatch();
    update();
  };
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

  function tick() {
    const { cart } = state;
    const before = cart.status;
    const sacks = cart.sacks;
    tickRefund(state);
    if (before === 'waiting' && cart.status === 'moving') dispatch();
    if (cart.bellTicks > 0 && cart.bellTicks <= TICKS_PER_SECOND * 3 &&
        cart.bellTicks % TICKS_PER_SECOND === 0) sound.play(mintCue('bell'));
    if (cart.sacks < sacks) {
      fx.theft = state.tick;
      sound.play(mintCue('theft'));
    }
    if (before === 'moving' && cart.status === 'safe') {
      fx.arrival = state.tick;
      sound.play(mintCue(cart.leg === state.board.legs.length ? 'village' : 'safe'));
    }
    for (const shot of state.shots) {
      fx.shots.set(cellKey(shot.cell), { at: state.tick, data: shot });
      sound.play(RECIPES[shot.tower === 'cannon' ? 'shot.cannon' : shot.tower === 'longbow' ? 'shot.longbow' : 'shot.musketeer'], .42);
    }
    if (state.phase === 'lost' && state.loss === 'town') sound.play(mintCue('lost'));
  }

  function frame(now: number) {
    const ticks = clock.frame(now - previous, rate);
    previous = now;
    const { phase, cart, lives, barricadeTicks } = state;
    const before = cart.status;
    const bell = seconds(cart.bellTicks);
    const sacks = cart.sacks;
    for (let i = 0; i < ticks && state.phase === 'wave'; i++) tick();
    if (lives > state.lives) sound.exit();
    if (phase !== state.phase || before !== cart.status || lives !== state.lives || sacks !== cart.sacks ||
        bell !== seconds(cart.bellTicks) || seconds(barricadeTicks) !== seconds(state.barricadeTicks) ||
        (state.pendingClear && !block.disabled)) update();
    if (phase !== 'wave') {
      const beforeStamp = tail < REFUND_RECEIPT_SECONDS;
      tail += clock.deltaMs / 1000;
      if (beforeStamp && tail >= REFUND_RECEIPT_SECONDS && state.refundId === count && phase === 'won') sound.play(stamp);
    }
    if (ticks && state.phase === 'wave') {
      guide();
      if (state.barricadeTicks) block.style.setProperty('--progress', String(state.barricadeTicks / state.board.specialTicks));
      const index = cart.leg - 1;
      const progress = canSendCart(state) ? cart.bellTicks / state.board.bellTicks[index] : cart.travelled / state.board.legLengths[index];
      action.style.setProperty('--progress', String(progress));
    }
    paint(() => { if (!chart?.open) draw(state, clock.nowMs / 1000, tail, fx); });
    requestAnimationFrame(frame);
  }
  controls();
  requestAnimationFrame(frame);
}

prepareMint(canvas).then(play).catch(error => {
  console.error(error);
  status.textContent = text.failed;
});
