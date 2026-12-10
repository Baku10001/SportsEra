export type FixtureParticipant = {
  kind: "team" | "student";
  id: string;
  name?: string;
};

export type Fixture = {
  round: number;
  matchNumber: number;
  home?: FixtureParticipant;
  away?: FixtureParticipant;
  nextMatchNumber?: number;
  nextSlot?: "HOME" | "AWAY";
  bye?: boolean;
};

function nextPowerOfTwo(value: number): number {
  let size = 1;
  while (size < value) size *= 2;
  return size;
}

function seedOrder(size: number): number[] {
  if (size <= 1) return [1];
  const previous = seedOrder(size / 2);
  const order: number[] = [];
  for (const seed of previous) {
    order.push(seed);
    order.push(size + 1 - seed);
  }
  return order;
}

/**
 * Generates a single-elimination bracket. When the participant count is not a
 * power of two, byes are distributed to the top seeds, and lone participants
 * are marked so they can advance without playing.
 */
export function generateSingleElimination(
  participants: FixtureParticipant[]
): Fixture[] {
  if (participants.length < 2) {
    throw new Error("At least two participants are required");
  }

  const bracketSize = nextPowerOfTwo(participants.length);
  const roundCount = Math.log2(bracketSize);
  const slots = seedOrder(bracketSize);

  const firstRoundSlots: (FixtureParticipant | undefined)[] = slots.map(
    (seed) => participants[seed - 1]
  );

  type Shell = {
    round: number;
    index: number;
    matchNumber: number;
    home?: FixtureParticipant;
    away?: FixtureParticipant;
    nextMatchNumber?: number;
    nextSlot?: "HOME" | "AWAY";
  };

  const shells: Shell[] = [];
  const roundOffsets: number[] = [];
  let counter = 1;

  for (let round = 1; round <= roundCount; round += 1) {
    roundOffsets[round] = counter;
    const matchesInRound = bracketSize / Math.pow(2, round);
    for (let index = 0; index < matchesInRound; index += 1) {
      shells.push({ round, index, matchNumber: counter });
      counter += 1;
    }
  }

  for (const shell of shells) {
    if (shell.round === roundCount) continue;
    const nextRound = shell.round + 1;
    const nextIndex = Math.floor(shell.index / 2);
    shell.nextMatchNumber = roundOffsets[nextRound] + nextIndex;
    shell.nextSlot = shell.index % 2 === 0 ? "HOME" : "AWAY";
  }

  const firstRound = shells.filter((s) => s.round === 1);
  firstRound.forEach((shell, index) => {
    shell.home = firstRoundSlots[index * 2];
    shell.away = firstRoundSlots[index * 2 + 1];
  });

  // Propagate lone participants (byes) into the next round.
  for (const shell of firstRound) {
    const filled = [shell.home, shell.away].filter(
      (p): p is FixtureParticipant => Boolean(p)
    );
    if (filled.length === 1 && shell.nextMatchNumber != null) {
      const next = shells.find((s) => s.matchNumber === shell.nextMatchNumber);
      if (next) {
        if (shell.nextSlot === "HOME") next.home = filled[0];
        else next.away = filled[0];
      }
    }
  }

  return shells.map((shell) => ({
    round: shell.round,
    matchNumber: shell.matchNumber,
    home: shell.home,
    away: shell.away,
    nextMatchNumber: shell.nextMatchNumber,
    nextSlot: shell.nextSlot,
    bye:
      shell.round === 1 &&
      Boolean(shell.home || shell.away) &&
      !(shell.home && shell.away),
  }));
}

/**
 * Generates a round-robin schedule using the circle method. Each participant
 * plays every other participant exactly once.
 */
export function generateRoundRobin(
  participants: FixtureParticipant[]
): Fixture[] {
  if (participants.length < 2) {
    throw new Error("At least two participants are required");
  }

  const rotation: (FixtureParticipant | null)[] = [...participants];
  if (rotation.length % 2 === 1) rotation.push(null);

  const roundCount = rotation.length - 1;
  const matchesPerRound = rotation.length / 2;
  const fixtures: Fixture[] = [];
  let matchNumber = 1;

  for (let round = 0; round < roundCount; round += 1) {
    for (let index = 0; index < matchesPerRound; index += 1) {
      const first = rotation[index];
      const second = rotation[rotation.length - 1 - index];
      if (!first || !second) continue;

      // Alternating home/away keeps the schedule balanced.
      const swap = round % 2 === 1;
      fixtures.push({
        round: round + 1,
        matchNumber,
        home: swap ? second : first,
        away: swap ? first : second,
      });
      matchNumber += 1;
    }

    const last = rotation.pop();
    if (last !== undefined) rotation.splice(1, 0, last);
  }

  return fixtures;
}
