// The screenshot scenes behind ?shot=cover|quest|return|end. Each one plays the
// real rules forward from a fresh world, steered by a simple autopilot that
// walks the pass with breadth-first search, picks up gear, fights what bars
// the way and waits out the gloom — so every frame is what a short game really
// looks like, and the same seed always gives the same frame.
import { MAP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';
import { T_GLOOM } from './world.js';

const key = (x, y) => `${x},${y}`;

/** Breadth-first path from the player to (tx, ty); `blocked` tiles are walls.
 * The search first avoids foe tiles, so the walk does not wade through a
 * crowd; only when no clear road exists does it allow a step onto a foe — a
 * bump attack — so a single foe squatting in a one-wide corridor can never
 * seal the road. */
function findPath(world, tx, ty, blocked = null, avoidFoes = true) {
  const p = world.state.player;
  if (p.x === tx && p.y === ty) return [];
  const prev = new Map();
  const seen = new Set([key(p.x, p.y)]);
  const queue = [{ x: p.x, y: p.y }];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP.cols || ny >= MAP.rows) continue;
      const k = key(nx, ny);
      if (seen.has(k)) continue;
      if (!world.isPassable(nx, ny, false)) continue;
      if (avoidFoes && world.foeAt(nx, ny) !== null && !(nx === tx && ny === ty)) continue;
      if (blocked !== null && blocked.has(k)) continue;
      seen.add(k);
      prev.set(k, cur);
      if (nx === tx && ny === ty) {
        const path = [{ x: tx, y: ty }];
        let at = cur;
        while (!(at.x === p.x && at.y === p.y)) {
          path.unshift(at);
          at = prev.get(key(at.x, at.y));
        }
        return path;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** A road to (tx, ty): clear of foes when the detour is short, straight through
 * them when it is not. A foe costs about two turns to bump through, so a
 * detour longer than the direct road plus three is never worth taking — the
 * old rule took a sixty-step detour to dodge one goat and the walk thrashed. */
function route(world, tx, ty, blocked = null) {
  const clear = findPath(world, tx, ty, blocked, true);
  const direct = findPath(world, tx, ty, blocked, false);
  if (clear === null) return direct;
  if (direct === null) return clear;
  return direct.length + 3 < clear.length ? direct : clear;
}

/** Fight back like a player would: torch a crowd, eat when hurt, bump the foe
 * that bars the next step. A crowd is never fought head-on — you torch it or
 * you keep walking, and a foe that steps up beside you does not bite that
 * turn, so the road itself is the retreat. (Fighting every adjacent foe bogs
 * the walk down: the crowd is endless and the road is not.) */
function defend(world, next = null) {
  const p = world.state.player;
  const adj = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const f = world.foeAt(p.x + dx, p.y + dy);
    if (f !== null) adj.push(f);
  }
  if (adj.length >= 2 && p.torches > 0) {
    world.act({ type: 'torch' });
    return true;
  }
  if (p.hp <= 5 && p.rations > 0) {
    world.act({ type: 'ration' });
    return true;
  }
  if (next !== null) {
    const f = world.foeAt(next.x, next.y);
    if (f !== null) {
      world.act({ type: 'move', dx: f.x - p.x, dy: f.y - p.y });
      return true;
    }
  }
  return false;
}

/** Walk the player to (tx, ty), bumping foes that bar the way. False when no road exists. */
function goTo(world, tx, ty, maxTurns = 400, blocked = null) {
  for (let turn = 0; turn < maxTurns; turn++) {
    if (world.state.outcome !== null) return false;
    const p = world.state.player;
    if (p.x === tx && p.y === ty) return true;
    const path = route(world, tx, ty, blocked);
    if (path === null || path.length === 0) return false;
    const next = path[0];
    if (defend(world, next)) continue;
    world.act({ type: 'move', dx: next.x - p.x, dy: next.y - p.y });
  }
  return false;
}

/** Walk to a tile next to (tx, ty) — close enough to fight or to talk to it. */
function goAdjacent(world, tx, ty, maxTurns = 400, blocked = null) {
  for (let turn = 0; turn < maxTurns; turn++) {
    if (world.state.outcome !== null) return false;
    const p = world.state.player;
    if (Math.abs(p.x - tx) + Math.abs(p.y - ty) === 1) return true;
    let best = null;
    let bestLen = Infinity;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const path = route(world, tx + dx, ty + dy, blocked);
      if (path !== null && path.length < bestLen) {
        bestLen = path.length;
        best = path;
      }
    }
    if (best === null || best.length === 0) return false;
    const next = best[0];
    if (defend(world, next)) continue;
    world.act({ type: 'move', dx: next.x - p.x, dy: next.y - p.y });
  }
  return false;
}

/** Collect one floor item, bumping off any foe squatting on it first. Retries the
 * walk when a fight eats the turn budget: a long fight in a corridor is not a
 * missing road. */
function collectItem(world, item) {
  for (let turn = 0; turn < 100 && world.state.outcome === null; turn++) {
    const p = world.state.player;
    if (p.x === item.x && p.y === item.y) return true;
    const squatter = world.foeAt(item.x, item.y);
    if (squatter !== null) {
      if (Math.abs(p.x - item.x) + Math.abs(p.y - item.y) === 1) {
        world.act({ type: 'move', dx: item.x - p.x, dy: item.y - p.y });
      } else if (!goAdjacent(world, item.x, item.y, 30)) {
        return false;
      }
      continue;
    }
    goTo(world, item.x, item.y, 200);
  }
  return world.state.player.x === item.x && world.state.player.y === item.y;
}

function wait(world, turns) {
  for (let i = 0; i < turns && world.state.outcome === null; i++) world.act({ type: 'wait' });
}

/** Gear of one kind, wherever the pass hid it. */
function gearSpot(world, gearId) {
  const item = world.state.items.find((i) => i.kind === 'gear' && i.gearId === gearId);
  return item === undefined ? null : item;
}

/** Collect the gear that gates the goal: lantern, rope, charm. */
function gatherGear(world) {
  for (const id of ['lantern', 'rope', 'charm']) {
    const spot = gearSpot(world, id);
    if (spot !== null) collectItem(world, spot);
  }
}

/** Drive out the beast: close in, bump it until it falls, eat when hurt. No
 * torch here — a scared Maw runs as fast as you walk, and the chase never ends. */
function slayBeast(world) {
  for (let turn = 0; turn < 120 && world.state.outcome === null; turn++) {
    const beast = world.state.foes.find((f) => f.kind === 'beast');
    if (beast === undefined) return true;
    const p = world.state.player;
    if (p.hp <= 3 && p.rations > 0) {
      world.act({ type: 'ration' });
      continue;
    }
    if (Math.abs(p.x - beast.x) + Math.abs(p.y - beast.y) === 1) {
      world.act({ type: 'move', dx: beast.x - p.x, dy: beast.y - p.y });
      continue;
    }
    // The approach can be a long walk across the pass; give it room.
    if (!goAdjacent(world, beast.x, beast.y, 200)) return false;
  }
  return world.state.foes.find((f) => f.kind === 'beast') === undefined;
}

/** Stock up before a hard fight: the nearest rations and a torch, off the floor. */
function collectSupplies(world) {
  const p = world.state.player;
  const byDistance = (a, b) => Math.abs(a.x - p.x) + Math.abs(a.y - p.y) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y));
  for (const item of world.state.items.filter((i) => i.kind === 'ration').sort(byDistance).slice(0, 2)) {
    collectItem(world, item);
    if (world.state.outcome !== null) return;
  }
  const torch = world.state.items.filter((i) => i.kind === 'torch').sort(byDistance)[0];
  if (torch !== undefined) collectItem(world, torch);
}

/** Play the quest through to its completion, whatever this seed's quest is. */
function finishQuest(world) {
  gatherGear(world);
  if (world.state.outcome !== null) return;
  const goal = world.state.goal;
  if (world.state.plan.questId === 'beast') {
    collectSupplies(world);
    slayBeast(world);
  } else {
    const goalItem = world.state.items.find((i) => i.x === goal.x && i.y === goal.y);
    if (goalItem !== undefined) collectItem(world, goalItem);
    else goTo(world, goal.x, goal.y);
    // The altar answers to a press as well as a step; the relic is lifted on the step.
    if (world.state.plan.questId === 'curse' && !world.state.questDone) {
      world.act({ type: 'interact' });
    }
  }
  wait(world, 1);
}

function stageCover(world) {
  gatherGear(world);
  if (world.state.outcome !== null) return { screen: SCREEN_OVER };
  // Find the nearest wolf and stand next to it: the encounter, with its choice, on screen.
  const p = world.state.player;
  let wolf = null;
  let wolfD = Infinity;
  for (const f of world.state.foes) {
    if (f.kind !== 'wolf') continue;
    const d = Math.abs(f.x - p.x) + Math.abs(f.y - p.y);
    if (d < wolfD) {
      wolfD = d;
      wolf = f;
    }
  }
  if (wolf !== null) {
    goAdjacent(world, wolf.x, wolf.y);
    wait(world, 2);
  }
  return { screen: SCREEN_PLAY };
}

function stageQuest(world) {
  finishQuest(world);
  return { screen: world.state.outcome === null ? SCREEN_PLAY : SCREEN_OVER };
}

function stageReturn(world) {
  finishQuest(world);
  if (world.state.outcome !== null) return { screen: SCREEN_OVER };
  // Walk a few steps back toward the Shrine through the changed pass,
  // fighting back like a player would — the storm wolves are waiting.
  const shrine = world.state.shrine;
  const path = route(world, shrine.x, shrine.y);
  if (path !== null) {
    let stepped = 0;
    for (let i = 0; i < 80 && stepped < 14 && world.state.outcome === null; i++) {
      const p = world.state.player;
      const next = path[stepped];
      if (next === undefined) break;
      if (defend(world, next)) continue;
      world.act({ type: 'move', dx: next.x - p.x, dy: next.y - p.y });
      stepped += 1;
    }
  }
  return { screen: SCREEN_PLAY };
}

function stageEnd(world) {
  // Walk into the gloom with no lantern and wait there: the mountain keeps you.
  // Gear tiles are walls to this walk, so no lantern is ever picked up. The
  // gloom tile chosen is the loneliest one — far from any foe — so the bitter
  // gloom itself, not a passing goat, is what takes you.
  const gearTiles = new Set(world.state.items.filter((i) => i.kind === 'gear').map((i) => key(i.x, i.y)));
  let gloom = null;
  let gloomScore = -Infinity;
  const p = world.state.player;
  for (let y = 0; y < MAP.rows; y++) {
    for (let x = 0; x < MAP.cols; x++) {
      if (world.at(x, y) !== T_GLOOM) continue;
      let nearestFoe = Infinity;
      for (const f of world.state.foes) nearestFoe = Math.min(nearestFoe, Math.abs(f.x - x) + Math.abs(f.y - y));
      const dPlayer = Math.abs(x - p.x) + Math.abs(y - p.y);
      const score = nearestFoe * 10 - dPlayer;
      if (score > gloomScore) {
        gloomScore = score;
        gloom = { x, y };
      }
    }
  }
  if (gloom !== null) goTo(world, gloom.x, gloom.y, 400, gearTiles);
  for (let i = 0; i < 200 && world.state.outcome === null; i++) {
    const here = world.at(world.state.player.x, world.state.player.y);
    if (here === T_GLOOM) world.act({ type: 'wait' });
    else if (gloom !== null) goTo(world, gloom.x, gloom.y, 10, gearTiles);
    else world.act({ type: 'wait' });
  }
  return { screen: world.state.outcome === null ? SCREEN_PLAY : SCREEN_OVER };
}

/**
 * Set `world` to the named scene (cover, quest, return or end; any other name is cover)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'quest') return stageQuest(world);
  if (name === 'return') return stageReturn(world);
  if (name === 'end') return stageEnd(world);
  return stageCover(world);
}
