import './preview.css';
import { sameCell, TICKS_PER_SECOND, type EnemyType, type WaveDef } from '../../sim';
import {
  canSail, canStartMarketWave, chooseMarket, createMarket, crossingTicks, LAND_SITES, marketChoices,
  paradeWindow, sail, setSupport, shoreTowers, startMarketWave, tickMarket, tide, type MarketState,
} from '../../sim/floatingMarket';
import { boardPaint } from '../boardPaint';
import { chapterSession } from '../chapterSession';
import { GameClock, STEP_MS } from '../loop';
import { CHAPTER_TEXT, MARKET_TEXT as text, TOWER_NAMES } from '../names';
import { MarketBoard, pierName } from './board';
import { makeChart } from './chart';
import { loadCast, type MarketCast } from './cast';

const byId = (id: string) => document.getElementById(id)!;
const button = (id: string) => byId(id) as HTMLButtonElement;
const action = button('action');
const pause = button('pause');
const speed = button('speed');
const resume = button('resume');
const restart = button('restart');
const next = button('next');
const repeat = button('repeat');
const browse = button('browse');
const levels = button('levels');
const status = byId('status');
const hint = byId('hint');
const guide = byId('guide');
const support = byId('support');
const sites = byId('sites');
const canvas = document.querySelector<HTMLCanvasElement>('#board canvas')!;
const session = chapterSession('market');
const mapLabel = session ? CHAPTER_TEXT.map : text.browse;
const nextLabel = session ? (session.hasNext ? CHAPTER_TEXT.next : CHAPTER_TEXT.map) : text.next;

byId('wave-label').textContent = text.wave;
byId('life-label').textContent = text.lives;
canvas.setAttribute('aria-label', text.board);
speed.setAttribute('aria-label', text.toggleSpeed);
browse.setAttribute('aria-label', mapLabel);
browse.title = mapLabel;
if (session) {
  browse.removeAttribute('aria-haspopup');
  browse.onclick = () => session.map();
  byId('act').dataset.chapter = '';
}
pause.setAttribute('aria-label', text.pause);
pause.innerHTML = '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M4 3h4v14H4zM12 3h4v14h-4z"/></svg>';
action.textContent = text.loading;
resume.textContent = text.resume;
levels.textContent = session ? CHAPTER_TEXT.map : text.levels;
next.textContent = nextLabel;

function preview(wave: WaveDef): string {
  const totals = new Map<EnemyType, number>();
  for (const group of wave.groups) totals.set(group.type, (totals.get(group.type) ?? 0) + group.count);
  return Array.from(totals, ([type, count]) => text.enemies(count, type)).join(text.separator);
}

function seconds(ticks: number) {
  return (Math.ceil(ticks * 10 / TICKS_PER_SECOND) / 10).toFixed(1);
}

function display(element: HTMLElement, content: string) {
  if (element.textContent !== content) element.textContent = content;
}

function directions(s: MarketState, award?: number) {
  const { marketId: id, ferry } = s;
  const { remainingTicks, used, berth, destination } = ferry;
  const chapter = text.chapters[id - 1];
  const bank = pierName(id, berth);
  const kills = s.deckKills;
  if (s.phase !== 'wave' || used) delete guide.dataset.tide;
  if (s.phase === 'won' || s.phase === 'lost') {
    const finale = id === 10 && s.phase === 'won';
    const heading = finale ? text.victory : s.phase === 'won' ? text.ended : text.lost;
    display(status, finale && award !== undefined ? heading + text.separator + CHAPTER_TEXT.award(award) : heading);
    display(hint, finale ? chapter.reply : id === 3 ? text.shots(kills) : text.tally(kills));
  } else if (s.phase === 'setup') {
    const shopping = id === 2 && s.wave === 0;
    const cost = s.choice === null ? text.budget : s.choice === 'longbow' ? text.paired : text.single;
    display(status, shopping ? cost : preview(s.fixedWaves[s.wave]));
    const fromStall = s.fixedWaves[s.wave].groups.some(g => g.road === 'stall');
    if (id === 4) display(hint, fromStall ? text.bothBanks : text.oneBank);
    else if (id === 8) display(hint, (s.choice === 'coupled' ? text.towTime : text.landTime)(seconds(crossingTicks(s))));
    else if (id === 9) display(hint, text.pierTime(s.choice === 'long', seconds(crossingTicks(s))));
    else if (shopping && s.choice) display(hint, s.choice === 'longbow' ? text.bowPlan : text.cannonPlan);
    else display(hint, id === 2 && !shopping ? chapter.lesson : chapter.setup);
  } else if (remainingTicks) {
    display(status, id === 3 ? text.crossing : text.moving);
    display(hint, id === 3 ? text.transit(remainingTicks / TICKS_PER_SECOND) :
      text.arriving(pierName(id, destination), seconds(remainingTicks)));
  } else if (id === 3) {
    display(status, [bank, ferry.cannon.cooldownTicks ? text.loadingShot : text.ready].join(text.separator));
    display(hint, used ? text.shots(kills) : text.lessons[s.wave - 1]);
  } else if (used) {
    display(status, s.cleanLanding ? text.light : [bank, text.moored].join(text.separator));
    display(hint, text.tally(kills));
  } else {
    const water = tide(s);
    const trip = crossingTicks(s);
    let cue: string = chapter.lesson;
    if (water) {
      const height = water.fast ? 'high' : 'low';
      if (guide.dataset.tide !== height) guide.dataset.tide = height;
      const parade = paradeWindow(s);
      if (parade) {
        const arrival = s.waveTick + trip;
        cue = arrival < parade.from ? text.beatEarly(seconds(parade.from - s.waveTick))
          : arrival <= parade.to ? text.beat : text.beatLate;
      }
      display(status, [text.tide(water.fast, seconds(water.remainingTicks)), text.normalTrip(seconds(trip))].join(text.separator));
    } else {
      display(status, [bank, TOWER_NAMES[ferry.cannon.type], text.normalTrip(seconds(trip))].join(text.separator));
    }
    display(hint, cue);
  }
}

function initialLevel() {
  const match = location.hash.match(/^#a(10|[1-9])$/i);
  return match ? Number(match[1]) : 1;
}

function play(cast: MarketCast) {
  let state = createMarket(session?.board ?? initialLevel());
  let rate = session?.speed ?? 1;
  let award: number | undefined;
  let resumeAfterChart = false;
  const clock = new GameClock();
  const ended = () => state.phase === 'won' || state.phase === 'lost';
  const spots = LAND_SITES.map((cell, i) => {
    const spot = document.createElement('button');
    const bank = i < 2 ? text.near : text.far;
    spot.setAttribute('aria-label', text.pier(bank, i % 2 + 1));
    spot.onclick = () => {
      if (state.choice === 'musketeer' || state.choice === 'tarpit') {
        if (setSupport(state, cell, state.choice)) update();
      }
    };
    sites.append(spot);
    return spot;
  });
  const board = new MarketBoard(canvas, cast, spots, state);
  const chart = session ? undefined : makeChart(id => {
    if (id === state.marketId && !ended()) dismiss();
    else begin(id);
  }, dismiss);

  function dismiss() {
    if (resumeAfterChart && !document.hidden) clock.paused = false;
    update();
  }
  function chooseLevel() {
    resumeAfterChart = !clock.paused;
    clock.paused = true;
    if (session) session.map();
    else chart?.show(state);
  }

  function setupControls() {
    const id = state.marketId;
    const chapter = text.chapters[id - 1];
    document.title = chapter.title;
    byId('act').textContent = session ? CHAPTER_TEXT.level(session.id) : text.act(id);
    document.querySelector('h1')!.textContent = chapter.title;
    support.setAttribute('aria-label', id === 3 ? text.support : text.group);
    support.replaceChildren();
    for (const choice of marketChoices(state)) {
      const pick = document.createElement('button');
      pick.id = choice;
      pick.textContent = choice === 'musketeer' || choice === 'tarpit' ? TOWER_NAMES[choice] : text.choice[choice];
      pick.onclick = () => {
        if (chooseMarket(state, choice)) update();
      };
      support.append(pick);
    }
    update();
  }

  function begin(id: number) {
    state = createMarket(id);
    award = undefined;
    clock.paused = false;
    clock.accMs = clock.nowMs = 0;
    cast.reset();
    board.setLevel(state);
    setupControls();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  function update() {
    const id = state.marketId;
    const chapter = text.chapters[id - 1];
    const setup = state.phase === 'setup';
    const won = state.phase === 'won';
    if (won && award === undefined) award = session?.win(state.lives, 0);
    const finale = won && id === text.chapters.length;
    const finished = ended();
    const covered = clock.paused || finished;
    byId('wave').textContent = text.counter(state.wave + Number(setup), state.fixedWaves.length);
    byId('lives').textContent = String(state.lives);
    speed.textContent = text.speed(rate);
    speed.setAttribute('aria-pressed', String(rate === 2));
    speed.disabled = covered;
    pause.disabled = covered;
    pause.hidden = finale;
    speed.hidden = finale;
    repeat.hidden = !finale;
    sites.hidden = id !== 3 || !setup;
    support.hidden = !setup || !marketChoices(state).length || (id === 2 && state.wave > 0);
    support.inert = sites.inert = covered;
    if (!sites.hidden) {
      const tower = shoreTowers(state)[0];
      spots.forEach((b, i) => b.setAttribute('aria-pressed', String(sameCell(tower.cell, LAND_SITES[i]))));
    }
    for (const pick of Array.from(support.children)) {
      pick.setAttribute('aria-pressed', String(pick.id === state.choice));
    }

    const needsDeck = setup && !canStartMarketWave(state);
    action.disabled = !finished && (covered || needsDeck || (!setup && !canSail(state)));
    const mode = session && won ? 'next' : finished ? 'again' : setup ? 'start'
      : state.ferry.remainingTicks ? 'sailing' : canSail(state) ? 'sail' : 'arrived';
    action.dataset.mode = mode;
    action.textContent = needsDeck ? text.chooseDeck : won && !session && finale ? text.levels
      : won ? nextLabel : text[mode];
    action.style.removeProperty('--progress');
    directions(state, award);
    // Leave the victory tableau visible when the wig comes drifting by.
    byId('curtain').hidden = !covered || finale;
    if (!covered || finale) return;
    const kills = state.deckKills;
    const score = (id === 3 ? text.score : text.deckScore)(state.lives, kills);
    byId('round').textContent = award === undefined ? score : CHAPTER_TEXT.award(award);
    document.querySelector('#curtain h2')!.textContent = finished ? won ? text.ended : text.lost : text.paused;
    byId('message').textContent = finished ? won ? chapter.reply : chapter.retry : chapter.setup;
    resume.hidden = finished;
    restart.textContent = finished ? text.again : text.restart;
    next.hidden = !won;
    if (won) next.title = session ? nextLabel : text.nextTitle(text.chapters[id].title);
  }

  function togglePause() {
    if (ended() || chart?.open) return;
    clock.paused = !clock.paused;
    update();
    if (clock.paused) resume.focus();
  }
  browse.onclick = levels.onclick = chooseLevel;
  pause.onclick = resume.onclick = togglePause;
  repeat.textContent = text.again;
  repeat.onclick = restart.onclick = () => begin(state.marketId);
  next.onclick = advance;
  speed.onclick = () => {
    rate = rate === 1 ? 2 : 1;
    session?.setSpeed(rate);
    update();
  };
  function advance() {
    if (state.phase !== 'won') return;
    if (session && session.hasNext) session.next();
    else if (session || state.marketId === text.chapters.length) chooseLevel();
    else begin(state.marketId + 1);
  }
  action.onclick = () => {
    if (state.phase === 'won') return advance();
    if (state.phase === 'lost') begin(state.marketId);
    else if (state.phase === 'setup') {
      if (startMarketWave(state)) cast.reset();
    } else sail(state);
    update();
  };
  document.addEventListener('keydown', e => {
    if (e.repeat || chart?.open) return;
    if (e.key === 'Escape') togglePause();
    if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      action.click();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.phase === 'wave' && !clock.paused) togglePause();
  });

  const paint = boardPaint();
  let previous = performance.now();
  function frame(now: number) {
    const ticks = clock.frame(now - previous, rate);
    previous = now;
    const { phase, lives } = state;
    const { cannon, berth } = state.ferry;
    const { cooldownTicks, kills } = cannon;
    for (let i = 0; i < ticks && state.phase === 'wave'; i++) {
      tickMarket(state);
      cast.tick(state);
    }
    if (phase !== state.phase || lives !== state.lives || berth !== state.ferry.berth ||
        !!cooldownTicks !== !!cannon.cooldownTicks || kills !== cannon.kills) update();
    const { remainingTicks, totalTicks } = state.ferry;
    if (ticks && state.phase === 'wave') {
      if (remainingTicks) action.style.setProperty('--progress', String(1 - remainingTicks / totalTicks));
      if (remainingTicks || state.marketId >= 5) directions(state);
    }
    paint(() => { if (!chart?.open) board.draw(clock.nowMs, clock.accMs / STEP_MS); });
    requestAnimationFrame(frame);
  }
  setupControls();
  requestAnimationFrame(frame);
}

loadCast().then(play).catch(error => {
  console.error(error);
  status.textContent = text.failed;
});
