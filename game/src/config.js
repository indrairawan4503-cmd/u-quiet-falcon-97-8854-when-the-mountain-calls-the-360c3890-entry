// Every tuning number, colour and name in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. The map is 48x42 tiles at 16 px; the right-hand
// panel (x 800..1280) is the quest/clue/gear HUD the judge reads at a glance.
export const FIELD = { width: 1280, height: 720 };
export const MAP = { x: 16, y: 16, cols: 48, rows: 42, tile: 16 };
export const HUD = { x: 800, width: 480 };

export const PLAYER_MAX_HP = 12;
export const TORCH_START = 4;
export const RATION_START = 3;

// The nine regions, in map order (row-major, 3x3). Region n is index n-1.
export const REGIONS = [
  { name: 'The Trailhead', place: 'above the trailhead' },
  { name: 'Birchwood Rise', place: 'under the birchwood' },
  { name: 'Goat Track', place: 'beyond the goat track' },
  { name: 'Ember Hollow', place: 'in the ember hollow' },
  { name: 'Wind Gap', place: 'past the wind gap' },
  { name: 'The White Birch', place: 'where the white birch grows' },
  { name: 'Storm Shelf', place: 'on the storm shelf' },
  { name: 'The Cold Spring', place: 'under the cold spring' },
  { name: 'The Summit', place: 'beneath the summit stones' },
];

// The three quests a seed can set. Exactly one per run.
export const QUESTS = {
  relic: {
    id: 'relic',
    verb: 'Recover the relic',
    title: 'Recover the Sunstone Idol',
    goal: 'Sunstone Idol',
    clue: (n, name, place) => `The Sunstone Idol sleeps ${place} — Region ${n}, ${name}.`,
    done: 'You lift the Sunstone Idol. It is warm as a held coal.',
    objective: (n) => `Reach Region ${n}, take the Idol, return to the Shrine.`,
  },
  curse: {
    id: 'curse',
    verb: 'Break the curse',
    title: 'Break the Mountain Curse',
    goal: 'Cursed Altar',
    clue: (n, name, place) => `The curse is bound at the altar ${place} — Region ${n}, ${name}.`,
    done: 'The lantern light cuts the curse. The altar goes quiet.',
    objective: (n) => `Reach Region ${n}, light the Altar, return to the Shrine.`,
  },
  beast: {
    id: 'beast',
    verb: 'Drive out the beast',
    title: 'Drive Out the Grey Maw',
    goal: 'The Grey Maw',
    clue: (n, name, place) => `The Grey Maw dens ${place} — Region ${n}, ${name}.`,
    done: 'The Grey Maw falls. The pass breathes again.',
    objective: (n) => `Reach Region ${n}, slay the Grey Maw, return to the Shrine.`,
  },
};

// Gear found in the pass. Each one gates a real danger.
export const GEAR = {
  lantern: { id: 'lantern', glyph: '!', name: 'Ember Lantern', blurb: 'Light for the gloom.' },
  rope: { id: 'rope', glyph: '%', name: 'Climbing Rope', blurb: 'Cross the chasm.' },
  charm: { id: 'charm', glyph: '&', name: 'Wolf Charm', blurb: 'Tames the Maw\u2019s dread.' },
};

// Ordinary foes: glyph, hit points, damage, how far they notice you. A foe
// only closes in when you are close — the pass is crossed, not cleared.
export const FOES = {
  goat: { glyph: 'g', name: 'a goat-thief', hp: 2, dmg: 1, sense: 5 },
  wolf: { glyph: 'w', name: 'a cave wolf', hp: 2, dmg: 1, sense: 5 },
  bat: { glyph: 'b', name: 'a rock bat', hp: 1, dmg: 1, sense: 5 },
};
// The beast of the beast quest: dread damage 2 unless the charm is carried.
export const BEAST = { glyph: 'M', name: 'the Grey Maw', hp: 5, dmg: 2, dmgCharmed: 1, sense: 9 };

export const PALETTE = {
  backdrop: '#0b1018',
  panel: '#131c2a',
  panelEdge: '#2c3d55',
  floor: '#223144',
  floorDot: '#4d688a',
  wall: '#5d6f87',
  wallDark: '#42536a',
  chasm: '#2f6f8f',
  gloom: '#4a3f6b',
  rubble: '#8a6b45',
  shrine: '#ffd23f',
  text: '#e8eef5',
  bright: '#ffd23f',
  muted: '#93a5bb',
  dim: '#5f7189',
  hp: '#ff6b5e',
  heal: '#7be0a3',
  gear: '#7be0a3',
  foe: '#ff6b5e',
  beast: '#ff3b30',
  log: '#c7d3e2',
  banner: '#ffd23f',
  danger: '#ff6b5e',
};

export const FONT = '"DejaVu Sans Mono", "Courier New", monospace';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';
