// The seed's one quest: which of the three it is, where its goal waits, what the
// true clue says, and which gear the pass holds. Nothing here draws or moves;
// world.js asks for the plan and builds the pass around it.
import { GEAR, QUESTS, REGIONS } from './config.js';

/**
 * Build the quest plan for a seed. The goal region is always one of the far
 * regions (6-9), the gear is always found on the way there, and the clue
 * always names the true goal region — a clue that lies would not be a clue.
 */
export function planQuest(random) {
  const questId = random.pick(['relic', 'curse', 'beast']);
  const quest = QUESTS[questId];
  const goalRegion = random.int(5, 8); // regions 6..9 (0-based index)
  const goal = REGIONS[goalRegion];
  const clue = quest.clue(goalRegion + 1, goal.name, goal.place);
  // Gear on the way in: lantern early, rope before the goal, charm mid-pass.
  const gearSpots = random.shuffle([1, 2, 3, 4]).slice(0, 3);
  const gear = [
    { ...GEAR.lantern, region: gearSpots[0] },
    { ...GEAR.rope, region: gearSpots[1] },
    { ...GEAR.charm, region: gearSpots[2] },
  ];
  // The gloom region is a different far region, never the goal, never the start.
  let gloomRegion = random.int(5, 8);
  while (gloomRegion === goalRegion) gloomRegion = random.int(5, 8);
  return { questId, quest, goalRegion, clue, gear, gloomRegion };
}

/** The run's opening lines: what the mountain asks of this seed. */
export function questIntro(plan) {
  return [
    `Seed ${plan.seed}: ${plan.quest.title}.`,
    `Clue — ${plan.clue}`,
    'One adventurer. Nine regions. The way back will not be the way in.',
  ];
}

/** The outcome line a finished run reports, win or death. */
export function outcomeText(state) {
  const q = state.plan.quest;
  if (state.outcome === 'win') {
    return [
      'THE MOUNTAIN LETS YOU GO',
      `${q.verb} — done. You carried the answer down to the Shrine.`,
      `Regions crossed: ${state.visited.size} of 9. Turns: ${state.turns}. Foes driven off: ${state.kills}.`,
    ];
  }
  return [
    'THE MOUNTAIN KEEPS YOU',
    `Slain by ${state.deathBy} in Region ${state.region + 1}, ${REGIONS[state.region].name}.`,
    state.questDone
      ? `${q.verb} — done, but the Shrine never saw you again.`
      : `${q.verb} — unfinished. ${state.plan.clue}`,
    `Regions crossed: ${state.visited.size} of 9. Turns: ${state.turns}. Foes driven off: ${state.kills}.`,
  ];
}
