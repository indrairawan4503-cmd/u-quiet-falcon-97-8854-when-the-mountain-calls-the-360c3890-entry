// The mountain itself: a seeded pass of nine connected regions, the one @
// adventurer, the foes, the gear, the quest goal, and the pass changing on the
// way back. No drawing and no browser in here; render.js paints this state.
import { BEAST, FOES, MAP, PLAYER_MAX_HP, RATION_START, REGIONS, TORCH_START } from './config.js';
import { createRandom } from './random.js';
import { foeDamage, foeName, foeStep } from './combat.js';
import { planQuest, questIntro } from './quest.js';

export const T_WALL = 0;
export const T_FLOOR = 1;
export const T_CHASM = 2;
export const T_GLOOM = 3;
export const T_RUBBLE = 4;
export const T_SHRINE = 5;

const CELL_W = 16;
const CELL_H = 14;
const key = (x, y) => `${x},${y}`;

function regionOf(x, y) {
  const col = Math.min(2, Math.max(0, Math.floor(x / CELL_W)));
  const row = Math.min(2, Math.max(0, Math.floor(y / CELL_H)));
  return row * 3 + col;
}

export function createWorld(seed) {
  let random = createRandom(seed);
  let plan = planQuest(random);
  plan.seed = seed;
  const W = MAP.cols;
  const H = MAP.rows;
  const grid = new Uint8Array(W * H);
  const rooms = [];
  const corridors = {}; // "a-b" -> tile list, for the rockfall that seals one road
  const fresh = new Set(); // tiles of the shortcut cut open on the way back
  const foes = [];
  const items = [];
  let shrine = { x: 0, y: 0 };
  let goal = null;

  const at = (x, y) => grid[y * W + x];
  const set = (x, y, t) => {
    grid[y * W + x] = t;
  };
  const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

  function carveRoom(r) {
    const col = r % 3;
    const row = Math.floor(r / 3);
    const w = random.int(11, 13);
    const h = random.int(9, 11);
    const x = col * CELL_W + random.int(1, CELL_W - w - 1);
    const y = row * CELL_H + random.int(1, CELL_H - h - 1);
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) set(i, j, T_FLOOR);
    }
    const room = { r, x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) };
    rooms.push(room);
    return room;
  }

  function carveCorridor(a, b, record) {
    let x = a.cx;
    let y = a.cy;
    const tiles = [];
    const carve = (cx, cy) => {
      if (at(cx, cy) === T_WALL) {
        set(cx, cy, T_FLOOR);
        tiles.push({ x: cx, y: cy });
      }
    };
    while (x !== b.cx) {
      carve(x, y);
      x += b.cx > x ? 1 : -1;
    }
    while (y !== b.cy) {
      carve(x, y);
      y += b.cy > y ? 1 : -1;
    }
    carve(x, y);
    if (record) corridors[`${a.r}-${b.r}`] = tiles;
    return tiles;
  }

  function randomFloorTile(room, margin = 1) {
    return {
      x: random.int(room.x + margin, room.x + room.w - 1 - margin),
      y: random.int(room.y + margin, room.y + room.h - 1 - margin),
    };
  }

  function build() {
    for (let r = 0; r < 9; r++) carveRoom(r);
    for (let r = 0; r < 9; r++) {
      const col = r % 3;
      const row = Math.floor(r / 3);
      if (col < 2) carveCorridor(rooms[r], rooms[r + 1], true);
      if (row < 2) carveCorridor(rooms[r], rooms[r + 3], true);
    }
    // The Shrine waits in Region 1; the adventurer starts beside it.
    const home = rooms[0];
    shrine = { x: home.cx, y: home.cy };
    set(shrine.x, shrine.y, T_SHRINE);
    // The goal waits in its region: a relic to lift, an altar to light, a beast to drive out.
    const goalRoom = rooms[plan.goalRegion];
    if (plan.questId === 'relic') {
      const spot = randomFloorTile(goalRoom);
      items.push({ kind: 'relic', x: spot.x, y: spot.y });
      goal = { kind: 'relic', x: spot.x, y: spot.y };
    } else if (plan.questId === 'curse') {
      const spot = { x: goalRoom.cx, y: goalRoom.cy };
      items.push({ kind: 'altar', x: spot.x, y: spot.y });
      goal = { kind: 'altar', x: spot.x, y: spot.y };
    } else {
      foes.push({ kind: 'beast', x: goalRoom.cx, y: goalRoom.cy, hp: BEAST.hp, scared: 0 });
      goal = { kind: 'beast', x: goalRoom.cx, y: goalRoom.cy };
    }
    // The chasm bars the goal region's doors: no rope, no way in.
    for (const from of [plan.goalRegion - 1, plan.goalRegion - 3]) {
      if (from < 0) continue;
      const col = plan.goalRegion % 3;
      const fromCol = from % 3;
      const fromRow = Math.floor(from / 3);
      const goalRow = Math.floor(plan.goalRegion / 3);
      if (from === plan.goalRegion - 1 && fromCol !== col - 1) continue;
      if (from === plan.goalRegion - 3 && fromRow !== goalRow - 1) continue;
      const tiles = corridors[`${from}-${plan.goalRegion}`] ?? [];
      const mid = tiles.slice(Math.floor(tiles.length / 2) - 1, Math.floor(tiles.length / 2) + 2);
      for (const t of mid) set(t.x, t.y, T_CHASM);
    }
    // The gloom settles on its region, with a cache for whoever braves it.
    const gloomRoom = rooms[plan.gloomRegion];
    for (let j = gloomRoom.y; j < gloomRoom.y + gloomRoom.h; j++) {
      for (let i = gloomRoom.x; i < gloomRoom.x + gloomRoom.w; i++) {
        if (at(i, j) === T_FLOOR && random.next() < 0.55) set(i, j, T_GLOOM);
      }
    }
    const cache = randomFloorTile(gloomRoom);
    items.push({ kind: 'ration', x: cache.x, y: cache.y });
    items.push({ kind: 'torch', x: cache.x + 1 <= gloomRoom.x + gloomRoom.w - 2 ? cache.x + 1 : cache.x - 1, y: cache.y });
    // Gear on the way in, one piece per region.
    for (const g of plan.gear) {
      const spot = randomFloorTile(rooms[g.region]);
      items.push({ kind: 'gear', gearId: g.id, x: spot.x, y: spot.y });
    }
    // Ordinary foes: one or two per region, one goat keeping the Trailhead.
    // The beast's own lair holds no lesser foes: the Maw is the region's foe,
    // and the fight with it is a clean one-on-one.
    for (let r = 0; r < 9; r++) {
      if (r === plan.goalRegion && plan.questId === 'beast') continue;
      const count = r === 0 ? 1 : random.int(1, 2);
      for (let n = 0; n < count; n++) {
        const kind = random.pick(['goat', 'goat', 'wolf', 'bat']);
        const spot = randomFloorTile(rooms[r]);
        if (r === 0 && Math.abs(spot.x - home.cx) + Math.abs(spot.y - home.cy) < 3) continue;
        foes.push({ kind, x: spot.x, y: spot.y, hp: FOES[kind].hp, scared: 0 });
      }
    }
    // A few loose rations and a torch bundle along the way.
    for (const r of random.shuffle([1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 4)) {
      const spot = randomFloorTile(rooms[r]);
      items.push({ kind: r % 2 === 0 ? 'ration' : 'torch', x: spot.x, y: spot.y });
    }
  }

  const state = {
    seed,
    plan,
    grid,
    rooms,
    foes,
    items,
    shrine,
    goal,
    fresh,
    player: { x: 0, y: 0, hp: PLAYER_MAX_HP, torches: TORCH_START, rations: RATION_START, gear: new Set() },
    region: 0,
    visited: new Set([0]),
    turns: 0,
    kills: 0,
    questDone: false,
    returning: false,
    changed: false,
    banner: null,
    bannerTurns: 0,
    outcome: null,
    deathBy: null,
    gloomTick: 0,
    log: [],
  };

  function log(line) {
    state.log.push(line);
    if (state.log.length > 40) state.log.shift();
  }

  function reset() {
    // A fresh run from the same seed is the same pass: re-derive the plan and
    // the map from the seed, so restarting never silently changes the mountain.
    random = createRandom(seed);
    plan = planQuest(random);
    plan.seed = seed;
    state.plan = plan;
    grid.fill(T_WALL);
    rooms.length = 0;
    foes.length = 0;
    items.length = 0;
    fresh.clear();
    for (const k of Object.keys(corridors)) delete corridors[k];
    build();
    // build() reassigns the goal and the shrine; hand the fresh ones to the state.
    state.goal = goal;
    state.shrine = shrine;
    const home = rooms[0];
    state.player.x = home.cx - 1;
    state.player.y = home.cy;
    state.player.hp = PLAYER_MAX_HP;
    state.player.torches = TORCH_START;
    state.player.rations = RATION_START;
    state.player.gear = new Set();
    state.region = 0;
    state.visited = new Set([0]);
    state.turns = 0;
    state.kills = 0;
    state.questDone = false;
    state.returning = false;
    state.changed = false;
    state.banner = null;
    state.bannerTurns = 0;
    state.outcome = null;
    state.deathBy = null;
    state.gloomTick = 0;
    state.log = [];
    for (const line of questIntro(plan)) log(line);
    log('Move with arrows / WASD / HJKL. One key, one turn.');
  }

  function foeAt(x, y) {
    return foes.find((f) => f.x === x && f.y === y) ?? null;
  }

  function itemAt(x, y) {
    return items.find((i) => i.x === x && i.y === y) ?? null;
  }

  function isPassable(x, y, forFoe) {
    if (!inBounds(x, y)) return false;
    const t = at(x, y);
    if (t === T_WALL || t === T_RUBBLE) return false;
    if (t === T_CHASM) return !forFoe && state.player.gear.has('rope');
    return true;
  }

  function hurtPlayer(amount, cause) {
    state.player.hp -= amount;
    if (state.player.hp <= 0) {
      state.player.hp = 0;
      state.outcome = 'dead';
      state.deathBy = cause;
      log(`You fall. ${cause} takes you.`);
    }
  }

  /** The pass changes on the way back: one road sealed, one shortcut cut, the storm in. */
  function triggerChange() {
    state.questDone = true;
    state.returning = true;
    state.changed = true;
    log(plan.quest.done);
    // The finished task steadies you for the way back.
    state.player.hp = Math.min(PLAYER_MAX_HP, state.player.hp + 3);
    log('The mountain\u2019s answer steadies you. (+3 HP)');
    // Rockfall seals the road you came in by.
    const from = plan.goalRegion - 1 >= 0 && (plan.goalRegion % 3) > 0 ? plan.goalRegion - 1 : plan.goalRegion - 3;
    const road = corridors[`${from}-${plan.goalRegion}`] ?? [];
    for (const t of road) set(t.x, t.y, T_RUBBLE);
    const roadName = REGIONS[from].name;
    // A fresh gap opens between Birchwood Rise and Ember Hollow.
    const gap = carveCorridor(rooms[1], rooms[3], false);
    for (const t of gap) fresh.add(key(t.x, t.y));
    // The storm spreads gloom over two more regions and sends wolves down.
    for (const r of random.shuffle([1, 2, 3, 4, 5, 6, 7, 8]).filter((r) => r !== plan.goalRegion).slice(0, 2)) {
      const room = rooms[r];
      for (let j = room.y; j < room.y + room.h; j++) {
        for (let i = room.x; i < room.x + room.w; i++) {
          if (at(i, j) === T_FLOOR && random.next() < 0.3) set(i, j, T_GLOOM);
        }
      }
    }
    // Storm wolves come down — but to a region on the way back, not onto your
    // head: the return journey should threaten you, not ambush you at the goal.
    const wolfRegion = random.shuffle([1, 2, 3, 4, 5, 6, 7, 8]).find((r) => r !== plan.goalRegion);
    for (let n = 0; n < 2; n++) {
      const spot = randomFloorTile(rooms[wolfRegion]);
      foes.push({ kind: 'wolf', x: spot.x, y: spot.y, hp: FOES.wolf.hp, scared: 0 });
    }
    state.banner = 'THE PASS HAS CHANGED';
    state.bannerTurns = 14;
    log(`THE PASS HAS CHANGED — rockfall seals the ${roadName} road.`);
    log('A fresh gap opens between Birchwood Rise and Ember Hollow.');
    log('Storm wolves come down from the heights. Return to the Shrine.');
  }

  function completeQuest() {
    if (state.questDone) return;
    triggerChange();
  }

  function pickUp() {
    const p = state.player;
    const item = itemAt(p.x, p.y);
    if (item === null) return;
    if (item.kind === 'gear') {
      p.gear.add(item.gearId);
      const g = plan.gear.find((g) => g.id === item.gearId);
      log(`You take the ${g.name} — ${g.blurb}`);
      items.splice(items.indexOf(item), 1);
    } else if (item.kind === 'ration') {
      p.rations += 1;
      log('You pocket a ration. (+1 ration)');
      items.splice(items.indexOf(item), 1);
    } else if (item.kind === 'torch') {
      p.torches += 1;
      log('You take a torch. (+1 torch)');
      items.splice(items.indexOf(item), 1);
    } else if (item.kind === 'relic') {
      items.splice(items.indexOf(item), 1);
      log('You lift the Sunstone Idol. It is warm as a held coal.');
      completeQuest();
    } else if (item.kind === 'altar') {
      if (p.gear.has('lantern')) {
        items.splice(items.indexOf(item), 1);
        completeQuest();
      } else {
        log('The dark hides the curse — you need light. (Find the Ember Lantern.)');
      }
    }
  }

  function checkShrine() {
    const p = state.player;
    if (p.x === shrine.x && p.y === shrine.y) {
      if (state.questDone) {
        state.outcome = 'win';
        log('You set the answer down at the Shrine. The mountain lets you go.');
      } else {
        log('The Shrine waits. The mountain\u2019s task is unfinished.');
      }
    }
  }

  function attackFoe(foe) {
    // One good hit drives off an ordinary foe; the Maw takes three.
    foe.hp -= 2;
    if (foe.hp <= 0) {
      foes.splice(foes.indexOf(foe), 1);
      state.kills += 1;
      log(`You drive off ${foeName(foe)}.`);
      if (foe.kind === 'beast') {
        completeQuest();
      } else if (random.next() < 0.3) {
        items.push({ kind: 'ration', x: foe.x, y: foe.y });
        log('It drops a ration.');
      }
    } else {
      log(`You strike ${foeName(foe)}. (${foe.hp} left)`);
    }
  }

  function throwTorch() {
    const p = state.player;
    if (p.torches <= 0) {
      log('No torches left.');
      return;
    }
    let best = null;
    let bestD = 99;
    for (const f of foes) {
      const d = Math.abs(f.x - p.x) + Math.abs(f.y - p.y);
      if (d <= 2 && d < bestD) {
        best = f;
        bestD = d;
      }
    }
    if (best === null) {
      log('No foe close enough for a torch.');
      return;
    }
    p.torches -= 1;
    best.scared = 3;
    best.hp -= 1;
    log(`You hurl a torch at ${foeName(best)} — it shrieks and flees! (${p.torches} torches left)`);
    if (best.hp <= 0) {
      foes.splice(foes.indexOf(best), 1);
      state.kills += 1;
      if (best.kind === 'beast') completeQuest();
    }
  }

  function eatRation() {
    const p = state.player;
    if (p.rations <= 0) {
      log('No rations left.');
      return;
    }
    if (p.hp >= PLAYER_MAX_HP) {
      log('You are already hale. Save the ration.');
      return;
    }
    p.rations -= 1;
    p.hp = Math.min(PLAYER_MAX_HP, p.hp + 4);
    log(`You eat a ration. (+4 HP, now ${p.hp}/${PLAYER_MAX_HP})`);
  }

  function foesAct() {
    const p = state.player;
    const canStep = (x, y) => {
      if (!isPassable(x, y, true)) return false;
      if (x === p.x && y === p.y) return false;
      return foeAt(x, y) === null;
    };
    for (const foe of foes.slice()) {
      if (state.outcome !== null) break;
      // A foe bites only when it starts its step beside you. One that steps up
      // beside you this turn does not bite yet — that is the turn you use to
      // step back, throw a torch, or strike first.
      if (Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y) === 1) {
        const dmg = foeDamage(foe, p.gear.has('charm'));
        log(`${foeName(foe)} bites you. (-${dmg} HP)`);
        hurtPlayer(dmg, foeName(foe));
        continue;
      }
      foeStep(foe, p, random, canStep);
    }
  }

  function hazards() {
    const p = state.player;
    if (at(p.x, p.y) === T_GLOOM && !p.gear.has('lantern')) {
      state.gloomTick += 1;
      if (state.gloomTick >= 2) {
        state.gloomTick = 0;
        log('The bitter gloom bites. (-1 HP)');
        hurtPlayer(1, 'the bitter gloom');
      }
    }
  }

  /** One keyboard turn. `action` is {type:'move',dx,dy} | wait | torch | ration | interact. */
  function act(action) {
    if (state.outcome !== null) return;
    const p = state.player;
    if (action.type === 'move') {
      const nx = p.x + action.dx;
      const ny = p.y + action.dy;
      const foe = inBounds(nx, ny) ? foeAt(nx, ny) : null;
      if (foe !== null) {
        attackFoe(foe);
      } else if (isPassable(nx, ny, false)) {
        p.x = nx;
        p.y = ny;
        pickUp();
        checkShrine();
      } else if (inBounds(nx, ny) && at(nx, ny) === T_CHASM) {
        log('A chasm yawns below. You need the Climbing Rope to cross.');
      } else if (inBounds(nx, ny) && at(nx, ny) === T_RUBBLE) {
        log('Rockfall. The road is sealed — find another way back.');
      } else {
        log('Stone. No way through.');
      }
    } else if (action.type === 'torch') {
      throwTorch();
    } else if (action.type === 'ration') {
      eatRation();
    } else if (action.type === 'interact') {
      const altarHere = itemAt(p.x, p.y)?.kind === 'altar';
      const altarNear = neighbours(p).some((s) => itemAt(s.x, s.y)?.kind === 'altar');
      if (altarHere || altarNear) {
        if (p.gear.has('lantern')) completeQuest();
        else log('The dark hides the curse — you need light. (Find the Ember Lantern.)');
      } else if (p.x === shrine.x && p.y === shrine.y) {
        checkShrine();
      } else {
        log('Nothing to do here.');
      }
    }
    // else 'wait': stand still and let the mountain come to you.
    if (state.outcome !== null) {
      state.turns += 1;
      return;
    }
    state.turns += 1;
    foesAct();
    if (state.outcome !== null) return;
    hazards();
    state.region = regionOf(p.x, p.y);
    state.visited.add(state.region);
    if (state.bannerTurns > 0) {
      state.bannerTurns -= 1;
      if (state.bannerTurns === 0) state.banner = null;
    }
  }

  function neighbours(p) {
    return [
      { x: p.x + 1, y: p.y },
      { x: p.x - 1, y: p.y },
      { x: p.x, y: p.y + 1 },
      { x: p.x, y: p.y - 1 },
    ];
  }

  /** The foe adjacent to the player, if any — the encounter the HUD names. */
  function adjacentFoe() {
    const p = state.player;
    for (const s of neighbours(p)) {
      const f = foeAt(s.x, s.y);
      if (f !== null) return f;
    }
    return null;
  }

  reset();
  return { state, reset, act, at, isPassable, foeAt, itemAt, regionOf, adjacentFoe, T_WALL, T_FLOOR, T_CHASM, T_GLOOM, T_RUBBLE, T_SHRINE };
}
