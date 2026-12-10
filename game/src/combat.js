// Combat and enemy behaviour: the numbers behind a fight and the one step each
// foe takes after the adventurer's turn. No drawing and no map building here;
// world.js owns the state, this file owns what a fight costs.
import { BEAST, FOES } from './config.js';

/** Damage a foe deals to the adventurer this turn (the beast's dread is 2 without the charm, 1 with it). */
export function foeDamage(foe, hasCharm) {
  if (foe.kind === 'beast') return hasCharm ? BEAST.dmgCharmed : BEAST.dmg;
  return FOES[foe.kind].dmg;
}

/** How far a foe notices the adventurer. */
export function foeSense(foe) {
  return foe.kind === 'beast' ? BEAST.sense : FOES[foe.kind].sense;
}

/** A foe's name as the log prints it. */
export function foeName(foe) {
  return foe.kind === 'beast' ? BEAST.name : FOES[foe.kind].name;
}

function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

/**
 * One foe's step after the adventurer's turn. A scared foe (torch) runs away;
 * a bat flits at random; any other foe inside its sense closes in, otherwise it
 * wanders. `canStep(x, y)` is the world's passability test for foes.
 */
export function foeStep(foe, player, random, canStep) {
  if (foe.scared > 0) {
    foe.scared -= 1;
    const away = bestStep(foe, player, random, canStep, (d) => -d);
    if (away !== null) {
      foe.x = away.x;
      foe.y = away.y;
    }
    return;
  }
  if (foe.kind === 'bat') {
    const step = randomStep(foe, random, canStep);
    if (step !== null) {
      foe.x = step.x;
      foe.y = step.y;
    }
    return;
  }
  const sense = foeSense(foe);
  if (manhattan(foe.x, foe.y, player.x, player.y) <= sense) {
    const toward = bestStep(foe, player, random, canStep, (d) => d);
    if (toward !== null) {
      foe.x = toward.x;
      foe.y = toward.y;
    }
    return;
  }
  const step = randomStep(foe, random, canStep);
  if (step !== null) {
    foe.x = step.x;
    foe.y = step.y;
  }
}

function neighbours(x, y) {
  return [
    { x: x + 1, y },
    { x: x - 1, y },
    { x, y: y + 1 },
    { x, y: y - 1 },
  ];
}

/** The neighbouring step that most improves (or worsens, for fleeing) the distance to the player. */
function bestStep(foe, player, random, canStep, score) {
  const here = manhattan(foe.x, foe.y, player.x, player.y);
  const options = neighbours(foe.x, foe.y).filter((s) => canStep(s.x, s.y));
  if (options.length === 0) return null;
  // Shuffle first so ties break differently each run, never in a fixed order.
  const shuffled = random.shuffle(options);
  let best = null;
  let bestScore = score(here);
  for (const s of shuffled) {
    const d = manhattan(s.x, s.y, player.x, player.y);
    if (score(d) < bestScore) {
      bestScore = score(d);
      best = s;
    }
  }
  return best;
}

function randomStep(foe, random, canStep) {
  const options = neighbours(foe.x, foe.y).filter((s) => canStep(s.x, s.y));
  if (options.length === 0) return null;
  return random.pick(options);
}
