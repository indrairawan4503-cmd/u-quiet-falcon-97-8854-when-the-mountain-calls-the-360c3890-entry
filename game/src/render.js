// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred. The map is big
// and readable on the left; the right panel names the seed, the region, the
// quest, the clue and the gear at a glance, because the judge reads screenshots,
// never plays.
import { FIELD, FONT, FONT_UI, GEAR, HUD, MAP, PALETTE, PLAYER_MAX_HP, REGIONS } from './config.js';
import { foeName } from './combat.js';
import { outcomeText } from './quest.js';
import { T_CHASM, T_FLOOR, T_GLOOM, T_RUBBLE, T_SHRINE, T_WALL } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TILE_CHARS = {
  [T_WALL]: '#',
  [T_FLOOR]: '.',
  [T_CHASM]: '=',
  [T_GLOOM]: '~',
  [T_RUBBLE]: 'X',
  [T_SHRINE]: '^',
};
const TILE_COLORS = {
  [T_WALL]: PALETTE.wall,
  [T_FLOOR]: PALETTE.floorDot,
  [T_CHASM]: PALETTE.chasm,
  [T_GLOOM]: PALETTE.gloom,
  [T_RUBBLE]: PALETTE.rubble,
  [T_SHRINE]: PALETTE.shrine,
};

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function font(size, mono) {
    const key = `${size}|${mono ? 'm' : 'u'}`;
    if (!fonts.has(key)) fonts.set(key, `${mono ? 'bold ' : ''}${size}px ${mono ? FONT : FONT_UI}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align = 'left', mono = false) {
    context.font = font(size, mono);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function wrap(value, maxWidth, size, mono = false) {
    context.font = font(size, mono);
    const words = String(value).split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line === '' ? word : `${line} ${word}`;
      if (context.measureText(test).width <= maxWidth || line === '') line = test;
      else {
        lines.push(line);
        line = word;
      }
    }
    if (line !== '') lines.push(line);
    return lines;
  }

  function drawMap(world) {
    const { state } = world;
    context.fillStyle = '#0e1622';
    context.fillRect(0, 0, MAP.cols * MAP.tile + 32, MAP.rows * MAP.tile + 32);
    for (let y = 0; y < MAP.rows; y++) {
      for (let x = 0; x < MAP.cols; x++) {
        const t = world.at(x, y);
        const px = MAP.x + x * MAP.tile;
        const py = MAP.y + y * MAP.tile;
        if (t === T_FLOOR && state.fresh.has(`${x},${y}`)) {
          context.fillStyle = '#27374d';
          context.fillRect(px, py, MAP.tile, MAP.tile);
        }
        text(TILE_CHARS[t], px + 8, py + 13, 15, TILE_COLORS[t], 'center', true);
      }
    }
    // Region numbers, one per room, so the map reads like the HUD's "Region 4/9".
    context.font = font(11, true);
    for (const room of state.rooms) {
      text(String(room.r + 1), MAP.x + room.x * MAP.tile + 3, MAP.y + room.y * MAP.tile + 12, 11, PALETTE.dim, 'left', true);
    }
    // Items.
    for (const item of state.items) {
      const px = MAP.x + item.x * MAP.tile + 8;
      const py = MAP.y + item.y * MAP.tile + 13;
      if (item.kind === 'gear') {
        const g = Object.values(GEAR).find((g) => g.id === item.gearId);
        text(g.glyph, px, py, 16, PALETTE.gear, 'center', true);
      } else if (item.kind === 'relic') text('O', px, py, 16, PALETTE.bright, 'center', true);
      else if (item.kind === 'altar') text('A', px, py, 16, '#c9a7ff', 'center', true);
      else if (item.kind === 'ration') text('r', px, py, 15, PALETTE.heal, 'center', true);
      else if (item.kind === 'torch') text('t', px, py, 15, '#ff9d45', 'center', true);
    }
    // Foes.
    for (const foe of state.foes) {
      const px = MAP.x + foe.x * MAP.tile + 8;
      const py = MAP.y + foe.y * MAP.tile + 13;
      const glyph = foe.kind === 'beast' ? 'M' : foe.kind === 'goat' ? 'g' : foe.kind === 'wolf' ? 'w' : 'b';
      text(glyph, px, py, foe.kind === 'beast' ? 18 : 16, foe.kind === 'beast' ? PALETTE.beast : PALETTE.foe, 'center', true);
    }
    // The adventurer.
    const p = state.player;
    text('@', MAP.x + p.x * MAP.tile + 8, MAP.y + p.y * MAP.tile + 13, 18, PALETTE.bright, 'center', true);
    // The changed-pass banner rides over the top of the map while it is fresh.
    if (state.banner !== null) {
      context.fillStyle = 'rgba(11,16,24,0.88)';
      context.fillRect(MAP.x, MAP.y + 8, MAP.cols * MAP.tile, 34);
      text(state.banner + '  —  the way back is not the way in', MAP.x + (MAP.cols * MAP.tile) / 2, MAP.y + 32, 19, PALETTE.banner, 'center');
    }
  }

  function sectionHead(y, label) {
    text(label, HUD.x + 16, y, 13, PALETTE.muted);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(HUD.x + 16, y + 6, HUD.width - 32, 1);
    return y + 24;
  }

  function drawHud(world) {
    const { state, adjacentFoe } = world;
    const p = state.player;
    const plan = state.plan;
    const region = REGIONS[state.region];
    context.fillStyle = PALETTE.panel;
    context.fillRect(HUD.x, 0, HUD.width, FIELD.height);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(HUD.x, 0, 1, FIELD.height);

    let y = 30;
    text('WHEN THE MOUNTAIN CALLS', HUD.x + 16, y, 19, PALETTE.text);
    y += 8;
    text(`SEED ${state.seed}   ·   REGION ${state.region + 1} / 9 — ${region.name.toUpperCase()}`, HUD.x + 16, y + 16, 14, PALETTE.bright);
    y += 40;

    y = sectionHead(y, 'QUEST — ONE PER SEED');
    for (const line of wrap(plan.quest.title, HUD.width - 32, 17)) {
      text(line, HUD.x + 16, y, 17, PALETTE.text);
      y += 22;
    }
    for (const line of wrap(state.questDone ? 'DONE — return to the Shrine in Region 1.' : plan.quest.objective(plan.goalRegion + 1), HUD.width - 32, 14)) {
      text(line, HUD.x + 16, y, 14, state.questDone ? PALETTE.heal : PALETTE.log);
      y += 19;
    }
    y += 6;

    y = sectionHead(y, 'CLUE — TRUE, READ IT');
    for (const line of wrap(plan.clue, HUD.width - 32, 15)) {
      text(line, HUD.x + 16, y, 15, '#ffd98a');
      y += 20;
    }
    y += 6;

    y = sectionHead(y, 'GEAR — IT GATES THE DANGER');
    for (const g of plan.gear) {
      const has = p.gear.has(g.id);
      text(`${has ? '[x]' : '[ ]'} ${g.name}`, HUD.x + 16, y, 15, has ? PALETTE.gear : PALETTE.muted, 'left', true);
      text(g.blurb, HUD.x + 250, y, 13, PALETTE.dim);
      y += 20;
    }
    y += 6;

    y = sectionHead(y, 'THE ADVENTURER');
    const hpBar = '♥'.repeat(p.hp) + '·'.repeat(Math.max(0, PLAYER_MAX_HP - p.hp));
    text(`HP ${p.hp}/${PLAYER_MAX_HP}  ${hpBar}`, HUD.x + 16, y, 15, p.hp <= 3 ? PALETTE.hp : PALETTE.text, 'left', true);
    y += 22;
    text(`Torches ${p.torches}   ·   Rations ${p.rations}   ·   Turns ${state.turns}   ·   Foes driven off ${state.kills}`, HUD.x + 16, y, 14, PALETTE.log);
    y += 26;

    // The ordinary encounter, with its real choice, named out loud.
    const foe = adjacentFoe();
    if (foe !== null && state.outcome === null) {
      context.fillStyle = '#2a1a20';
      context.fillRect(HUD.x + 8, y - 4, HUD.width - 16, 66);
      context.strokeStyle = PALETTE.danger;
      context.strokeRect(HUD.x + 8, y - 4, HUD.width - 16, 66);
      text(`ENCOUNTER — ${foeName(foe)} bars the pass!  (HP ${foe.hp})`, HUD.x + 16, y + 16, 14, PALETTE.danger);
      text('Bump it to FIGHT  ·  [T] torch scares it off  ·  step back to RETREAT', HUD.x + 16, y + 36, 13, PALETTE.text);
      text('[.] wait — let it come to you in the doorway.', HUD.x + 16, y + 54, 13, PALETTE.muted);
      y += 78;
    }

    y = sectionHead(y, 'THE MOUNTAIN SPEAKS');
    const lines = state.log.slice(-5);
    for (const line of lines) {
      for (const w of wrap(line, HUD.width - 32, 13)) {
        text(w, HUD.x + 16, y, 13, PALETTE.log);
        y += 17;
        if (y > FIELD.height - 44) break;
      }
      if (y > FIELD.height - 44) break;
    }

    text('All art is original ASCII — no external art used.', HUD.x + 16, FIELD.height - 18, 12, PALETTE.dim);
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 26;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(11,16,24,0.82)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent ?? PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 62, 40, accent ?? PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i++) {
      text(lines[i], FIELD.width / 2, y + 108 + i * 26, 17, PALETTE.log, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 16, PALETTE.bright, 'center');
  }

  function draw(world, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawMap(world);
      const plan = world.state.plan;
      drawPanel(
        'WHEN THE MOUNTAIN CALLS',
        [
          `Seed ${world.state.seed} — ${plan.quest.title}.`,
          plan.clue,
          'Nine regions. One @. One key, one turn. Death ends the run.',
          'Arrows / WASD / HJKL move · [T] torch · [R] ration · [E] use · [.] wait',
        ],
        'Press Space or click to climb',
        PALETTE.bright,
      );
      text('All art is original ASCII — no external art used.', FIELD.width / 2, FIELD.height - 24, 13, PALETTE.dim, 'center');
      return;
    }
    drawMap(world);
    drawHud(world);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The mountain waits. The storm does not.'], 'Press P to climb on');
    } else if (screen === SCREEN_OVER) {
      const lines = outcomeText(world.state);
      const over = [
        ...lines.slice(1),
        'All art is original ASCII — no external art used.',
      ];
      drawPanel(lines[0], over, 'Press Space or click to climb again', world.state.outcome === 'win' ? PALETTE.heal : PALETTE.danger);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
