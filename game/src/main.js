// Boot and the one loop: the game is turn-based, so the loop only wakes when
// input arrives — one keypress, one turn, one repaint. The game moves between
// four screens: title, play, paused and game over.
//
// ?seed=N fixes the pass. ?shot=cover|quest|return|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
// A handle for live debugging and automated play tests; the game never reads it.
window.__world = world;

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each turn's news.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    renderer.draw(world, screen);
    announce(`Playing. ${world.state.plan.quest.title}. ${world.state.plan.clue}`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    renderer.draw(world, screen);
    const s = world.state;
    announce(s.outcome === 'win' ? 'You made it down. The mountain lets you go.' : `The mountain keeps you. Slain by ${s.deathBy}.`);
  }

  function frame() {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      renderer.draw(world, screen);
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      renderer.draw(world, screen);
      announce('Playing.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const turns = input.takeTurns();
    if (turns.length === 0) return;
    for (const turn of turns) {
      world.act(turn);
      if (world.state.outcome !== null) break;
    }
    const last = world.state.log[world.state.log.length - 1] ?? '';
    announce(last);
    renderer.draw(world, screen);
    if (world.state.outcome !== null) endGame();
  }

  // Leaving the tab pauses a running game rather than letting the mountain move unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      renderer.draw(world, screen);
      announce('Paused.');
    }
  });

  announce('When the Mountain Calls. Press Space or click to climb.');
  renderer.draw(world, SCREEN_TITLE);
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
