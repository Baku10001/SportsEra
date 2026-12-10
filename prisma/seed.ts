import { Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

import {
  generateRoundRobin,
  generateSingleElimination,
  type Fixture,
  type FixtureParticipant,
} from "../src/lib/fixtures";

const prisma = new PrismaClient();

const DAY = 24 * 60 * 60 * 1000;

function daysFromNow(days: number, hour = 9, minute = 0): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function dateWithOffset(base: Date, days: number, hour: number, minute = 0): Date {
  const date = new Date(base.getTime() + days * DAY);
  date.setHours(hour, minute, 0, 0);
  return date;
}

const FIRST_NAMES = [
  "Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Reyansh", "Ayaan",
  "Krishna", "Ishaan", "Shaurya", "Atharv", "Advik", "Pranav", "Dhruv", "Kabir",
  "Rohan", "Rudra", "Yash", "Dev", "Ananya", "Diya", "Aadhya", "Saanvi",
  "Ira", "Anika", "Navya", "Kiara", "Myra", "Sara", "Riya", "Aarohi",
  "Prisha", "Meera", "Tara", "Isha", "Nitya", "Avni", "Mahika", "Zoya",
  "Kavya", "Pari", "Tanvi", "Sneha", "Nisha", "Aisha", "Mira", "Rhea",
];

const LAST_NAMES = [
  "Sharma", "Verma", "Gupta", "Mehta", "Patel", "Reddy", "Nair", "Iyer",
  "Menon", "Bose", "Chatterjee", "Das", "Kulkarni", "Joshi", "Kapoor", "Malhotra",
  "Bhatia", "Rao", "Naidu", "Pillai", "Singh", "Yadav", "Mishra", "Saxena",
  "Agarwal", "Jain", "Shah", "Chopra", "Khanna", "Sethi", "Banerjee", "Ghosh",
  "Dutta", "Sen", "Roy", "Chakraborty", "Pandey", "Tiwari", "Dubey", "Shukla",
  "Bajaj", "Talwar", "Grover", "Anand", "Kohli", "Sodhi", "Bhat", "Kamath",
];

const COURSE_CODES = ["CS", "IT", "EC", "EE", "ME", "CE", "BA", "BD"];
const DEPARTMENTS = [
  "Computer Science", "Information Technology", "Electronics", "Electrical",
  "Mechanical", "Civil", "Management", "Design",
];
const COURSES = [
  "B.Tech CSE", "B.Tech IT", "B.Tech ECE", "B.Tech EE",
  "B.Tech ME", "B.Tech CE", "BBA", "B.Des",
];

type SeedParticipant = FixtureParticipant & { name: string };

function scoreFor(
  sport: string,
  matchNumber: number
): { home: number; away: number; winnerSide: "HOME" | "AWAY" } {
  switch (sport) {
    case "Basketball": {
      const home = 68 + ((matchNumber * 7) % 24);
      const away = 62 + ((matchNumber * 5) % 22);
      return home === away
        ? { home: home + 2, away, winnerSide: "HOME" }
        : { home, away, winnerSide: home > away ? "HOME" : "AWAY" };
    }
    case "Cricket": {
      const home = 140 + ((matchNumber * 13) % 60);
      const away = 130 + ((matchNumber * 11) % 55);
      return home === away
        ? { home: home + 6, away, winnerSide: "HOME" }
        : { home, away, winnerSide: home > away ? "HOME" : "AWAY" };
    }
    case "Valorant": {
      const winnerWins = 13;
      const loserWins = 4 + (matchNumber % 7);
      return matchNumber % 2 === 0
        ? { home: winnerWins, away: loserWins, winnerSide: "HOME" }
        : { home: loserWins, away: winnerWins, winnerSide: "AWAY" };
    }
    case "Badminton":
    case "Table Tennis": {
      return matchNumber % 2 === 0
        ? { home: 2, away: matchNumber % 3 === 0 ? 1 : 0, winnerSide: "HOME" }
        : { home: matchNumber % 3 === 0 ? 1 : 0, away: 2, winnerSide: "AWAY" };
    }
    case "Chess": {
      return matchNumber % 2 === 0
        ? { home: 1, away: 0, winnerSide: "HOME" }
        : { home: 0, away: 1, winnerSide: "AWAY" };
    }
    case "Football": {
      const home = 1 + (matchNumber % 4);
      const away = matchNumber % 3;
      return home === away
        ? { home: home + 1, away, winnerSide: "HOME" }
        : { home, away, winnerSide: home > away ? "HOME" : "AWAY" };
    }
    default: {
      const home = 2 + (matchNumber % 3);
      const away = 1 + (matchNumber % 2);
      return home === away
        ? { home: home + 1, away, winnerSide: "HOME" }
        : { home, away, winnerSide: home > away ? "HOME" : "AWAY" };
    }
  }
}

type SeedEvent = {
  id: string;
  slug: string;
  sport: string;
  startDate: Date;
  matchDuration: number;
  venueId: string | null;
};

async function createKnockout(
  event: SeedEvent,
  participants: SeedParticipant[],
  options: {
    completeRounds: number;
    liveMatchNumbers?: number[];
    scorekeeperId?: string;
    statusForFixture?: (fixture: Fixture, roundCount: number) => "COMPLETED" | "LIVE" | "SCHEDULED" | "BYE";
  }
) {
  const fixtures = generateSingleElimination(participants);
  const roundCount = Math.max(...fixtures.map((f) => f.round));
  const idsByNumber = new Map<number, string>();
  const fixturesByNumber = new Map<number, Fixture>();

  const sorted = [...fixtures].sort((a, b) => b.matchNumber - a.matchNumber);

  for (const fixture of sorted) {
    const perRoundIndex = fixtures
      .filter((f) => f.round === fixture.round)
      .findIndex((f) => f.matchNumber === fixture.matchNumber);

    const nextMatchId = fixture.nextMatchNumber
      ? idsByNumber.get(fixture.nextMatchNumber) ?? null
      : null;

    const match = await prisma.match.create({
      data: {
        eventId: event.id,
        round: fixture.round,
        matchNumber: fixture.matchNumber,
        scheduledAt: dateWithOffset(
          event.startDate,
          (fixture.round - 1) * 2,
          9 + perRoundIndex * 2
        ),
        venueId: event.venueId,
        scorekeeperId: options.scorekeeperId ?? null,
        nextMatchId,
        nextSlot: fixture.nextSlot ?? null,
        status: "SCHEDULED",
      },
    });
    idsByNumber.set(fixture.matchNumber, match.id);
    fixturesByNumber.set(fixture.matchNumber, fixture);

    if (fixture.home) {
      await prisma.matchParticipant.create({
        data: {
          matchId: match.id,
          side: "HOME",
          teamId: fixture.home.kind === "team" ? fixture.home.id : null,
          studentId: fixture.home.kind === "student" ? fixture.home.id : null,
        },
      });
    }
    if (fixture.away) {
      await prisma.matchParticipant.create({
        data: {
          matchId: match.id,
          side: "AWAY",
          teamId: fixture.away.kind === "team" ? fixture.away.id : null,
          studentId: fixture.away.kind === "student" ? fixture.away.id : null,
        },
      });
    }
  }

  const advanceWinner = async (
    fixture: Fixture,
    winnerSide: "HOME" | "AWAY"
  ) => {
    if (!fixture.nextMatchNumber || !fixture.nextSlot) return;
    const participant =
      winnerSide === "HOME" ? fixture.home : fixture.away;
    if (!participant) return;
    const nextId = idsByNumber.get(fixture.nextMatchNumber);
    if (!nextId) return;
    await prisma.matchParticipant.upsert({
      where: { matchId_side: { matchId: nextId, side: fixture.nextSlot } },
      create: {
        matchId: nextId,
        side: fixture.nextSlot,
        teamId: participant.kind === "team" ? participant.id : null,
        studentId: participant.kind === "student" ? participant.id : null,
      },
      update: {
        teamId: participant.kind === "team" ? participant.id : null,
        studentId: participant.kind === "student" ? participant.id : null,
      },
    });
  };

  for (const fixture of fixtures.sort((a, b) => a.matchNumber - b.matchNumber)) {
    const matchId = idsByNumber.get(fixture.matchNumber)!;
    const plannedStatus = options.statusForFixture
      ? options.statusForFixture(fixture, roundCount)
      : fixture.round <= options.completeRounds
        ? "COMPLETED"
        : options.liveMatchNumbers?.includes(fixture.matchNumber)
          ? "LIVE"
          : "SCHEDULED";

    if (plannedStatus === "BYE" || fixture.bye) {
      const winnerSide: "HOME" | "AWAY" = fixture.home ? "HOME" : "AWAY";
      await prisma.match.update({
        where: { id: matchId },
        data: { status: "BYE", winnerSide },
      });
      await advanceWinner(fixture, winnerSide);
      continue;
    }

    if (plannedStatus === "COMPLETED") {
      const score = scoreFor(event.sport, fixture.matchNumber);
      await prisma.match.update({
        where: { id: matchId },
        data: {
          status: "COMPLETED",
          homeScore: score.home,
          awayScore: score.away,
          winnerSide: score.winnerSide,
          completedAt: dateWithOffset(
            event.startDate,
            (fixture.round - 1) * 2,
            11 + (fixture.matchNumber % 6)
          ),
        },
      });
      await advanceWinner(fixture, score.winnerSide);
      continue;
    }

    if (plannedStatus === "LIVE") {
      const score = scoreFor(event.sport, fixture.matchNumber);
      await prisma.match.update({
        where: { id: matchId },
        data: {
          status: "LIVE",
          homeScore: Math.max(0, score.home - 1),
          awayScore: score.away,
          scheduledAt: new Date(Date.now() - 35 * 60 * 1000),
        },
      });
    }
  }
}

async function createRoundRobin(
  event: SeedEvent,
  participants: SeedParticipant[],
  options: {
    completedCount: number;
    liveIndex?: number;
    scorekeeperId?: string;
    allCompleted?: boolean;
  }
) {
  const fixtures = generateRoundRobin(participants);
  const idByNumber = new Map<number, string>();

  for (const fixture of fixtures) {
    const match = await prisma.match.create({
      data: {
        eventId: event.id,
        round: fixture.round,
        matchNumber: fixture.matchNumber,
        scheduledAt: dateWithOffset(
          event.startDate,
          Math.floor((fixture.matchNumber - 1) / 4),
          9 + ((fixture.matchNumber - 1) % 4) * 2
        ),
        venueId: event.venueId,
        scorekeeperId: options.scorekeeperId ?? null,
        status: "SCHEDULED",
      },
    });
    idByNumber.set(fixture.matchNumber, match.id);

    if (fixture.home) {
      await prisma.matchParticipant.create({
        data: {
          matchId: match.id,
          side: "HOME",
          teamId: fixture.home.kind === "team" ? fixture.home.id : null,
          studentId: fixture.home.kind === "student" ? fixture.home.id : null,
        },
      });
    }
    if (fixture.away) {
      await prisma.matchParticipant.create({
        data: {
          matchId: match.id,
          side: "AWAY",
          teamId: fixture.away.kind === "team" ? fixture.away.id : null,
          studentId: fixture.away.kind === "student" ? fixture.away.id : null,
        },
      });
    }
  }

  const liveIndex = options.liveIndex ?? -1;
  for (let index = 0; index < fixtures.length; index += 1) {
    const fixture = fixtures[index];
    const matchId = idByNumber.get(fixture.matchNumber)!;

    if (options.allCompleted || index < options.completedCount) {
      const score = scoreFor(event.sport, fixture.matchNumber);
      await prisma.match.update({
        where: { id: matchId },
        data: {
          status: "COMPLETED",
          homeScore: score.home,
          awayScore: score.away,
          winnerSide: score.winnerSide,
          completedAt: dateWithOffset(
            event.startDate,
            Math.floor(index / 4),
            11 + (index % 4)
          ),
        },
      });
    } else if (index === liveIndex) {
      const score = scoreFor(event.sport, fixture.matchNumber);
      await prisma.match.update({
        where: { id: matchId },
        data: {
          status: "LIVE",
          homeScore: Math.max(0, score.home - 2),
          awayScore: score.away,
          scheduledAt: new Date(Date.now() - 25 * 60 * 1000),
        },
      });
    }
  }
}

async function main() {
  console.log("Cleaning database…");
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.scoreHistory.deleteMany();
  await prisma.conflictRecord.deleteMany();
  await prisma.matchParticipant.deleteMany();
  await prisma.match.deleteMany();
  await prisma.registration.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.team.deleteMany();
  await prisma.eventCoordinator.deleteMany();
  await prisma.event.deleteMany();
  await prisma.student.deleteMany();
  await prisma.venue.deleteMany();
  await prisma.user.deleteMany();

  console.log("Creating users…");
  const seedPassword = process.env.SEED_PASSWORD?.trim();
  if (!seedPassword || seedPassword.length < 12) {
    throw new Error(
      "SEED_PASSWORD must be set to a password with at least 12 characters before seeding."
    );
  }
  const passwordHash = await bcrypt.hash(seedPassword, 12);

  const [admin, organizer, coordinator, scorekeeper] = await Promise.all([
    prisma.user.create({
      data: {
        email: "admin@astra.arena",
        name: "Ishita Raghav",
        passwordHash,
        role: "SUPER_ADMIN",
      },
    }),
    prisma.user.create({
      data: {
        email: "organizer@astra.arena",
        name: "Kabir Anand",
        passwordHash,
        role: "ORGANIZER",
      },
    }),
    prisma.user.create({
      data: {
        email: "coordinator@astra.arena",
        name: "Priya Nair",
        passwordHash,
        role: "COORDINATOR",
      },
    }),
    prisma.user.create({
      data: {
        email: "scorekeeper@astra.arena",
        name: "Arjun Mehta",
        passwordHash,
        role: "SCOREKEEPER",
      },
    }),
  ]);

  console.log("Creating venues…");
  const [mainArena, courtB, turf, esportsLab, indoorHall] = await Promise.all([
    prisma.venue.create({
      data: { name: "Main Arena", location: "Sports Complex, Block A", capacity: 2500 },
    }),
    prisma.venue.create({
      data: { name: "Court B", location: "Indoor Stadium, Block C", capacity: 800 },
    }),
    prisma.venue.create({
      data: { name: "Turf Ground", location: "North Campus", capacity: 1200 },
    }),
    prisma.venue.create({
      data: { name: "Esports Lab", location: "Tech Centre, Level 2", capacity: 200 },
    }),
    prisma.venue.create({
      data: { name: "Indoor Hall 1", location: "Sports Complex, Block B", capacity: 500 },
    }),
  ]);

  console.log("Creating students…");
  const students: Prisma.StudentGetPayload<Record<string, never>>[] = [];
  for (let index = 0; index < 48; index += 1) {
    const first = FIRST_NAMES[index];
    const last = LAST_NAMES[(index * 7 + 3) % LAST_NAMES.length];
    const courseIndex = index % 8;
    const studentId = `2024${COURSE_CODES[courseIndex]}${String(index + 1).padStart(3, "0")}`;
    const student = await prisma.student.create({
      data: {
        studentId,
        fullName: `${first} ${last}`,
        email: `${first.toLowerCase()}.${last.toLowerCase()}${index + 1}@astra.edu`,
        phone: `9${String(800000000 + index * 137).padStart(9, "0")}`,
        course: COURSES[courseIndex],
        department: DEPARTMENTS[courseIndex],
        semester: String(3 + (index % 6)),
        eligibility: index === 47 ? "PENDING" : "ELIGIBLE",
        active: true,
      },
    });
    students.push(student);
  }

  console.log("Creating events…");
  const eventInclude = {} as const;

  const football = await prisma.event.create({
    data: {
      slug: "football-championship",
      name: "Football Championship",
      description:
        "The flagship 8-a-side football tournament. Fast, physical, and loud — the turf will decide who takes the crown.",
      category: "SPORT",
      sport: "Football",
      format: "SINGLE_ELIMINATION",
      participantType: "TEAM",
      teamMinSize: 5,
      teamMaxSize: 9,
      maxCapacity: 8,
      imageUrl: "/images/events/football.jpg",
      venueId: turf.id,
      registrationOpen: daysFromNow(-22),
      registrationClose: daysFromNow(-5),
      startDate: daysFromNow(-2, 9),
      endDate: daysFromNow(4, 18),
      matchDuration: 90,
      status: "ONGOING",
      featured: true,
      rules:
        "8-a-side. 30-minute halves. Rolling substitutions (max 3 per window). Yellow cards carry across rounds. Knockout format — extra time and penalties decide drawn matches.",
      eligibility: "Open to all currently enrolled students. Each squad must have 5–9 players.",
      tieBreakRules: "Extra time (2×10 min), then penalty shootout.",
      schedulePublishedAt: daysFromNow(-4),
    },
  });

  const basketball = await prisma.event.create({
    data: {
      slug: "basketball-league",
      name: "Basketball League",
      description:
        "Six squads, one league table. Every possession matters in a race that will go down to the final buzzer.",
      category: "SPORT",
      sport: "Basketball",
      format: "ROUND_ROBIN",
      participantType: "TEAM",
      teamMinSize: 5,
      teamMaxSize: 8,
      maxCapacity: 6,
      imageUrl: "/images/events/basketball.jpg",
      venueId: courtB.id,
      registrationOpen: daysFromNow(-22),
      registrationClose: daysFromNow(-5),
      startDate: daysFromNow(-2, 10),
      endDate: daysFromNow(5, 19),
      matchDuration: 60,
      status: "ONGOING",
      featured: true,
      rules:
        "Full-court 5v5. Four 10-minute quarters. FIBA rules apply. Each team plays every other team once; top two advance to the championship game.",
      eligibility: "Open to all enrolled students. Teams of 5–8 players.",
      tieBreakRules: "Head-to-head record, then point differential.",
      schedulePublishedAt: daysFromNow(-4),
    },
  });

  const volleyball = await prisma.event.create({
    data: {
      slug: "volleyball-league",
      name: "Volleyball League",
      description:
        "Rally. Spike. Repeat. A round-robin battle of net play and nerve.",
      category: "SPORT",
      sport: "Volleyball",
      format: "ROUND_ROBIN",
      participantType: "TEAM",
      teamMinSize: 6,
      teamMaxSize: 9,
      maxCapacity: 6,
      imageUrl: "/images/events/volleyball.jpg",
      venueId: indoorHall.id,
      registrationOpen: daysFromNow(-20),
      registrationClose: daysFromNow(-4),
      startDate: daysFromNow(-1, 9),
      endDate: daysFromNow(4, 18),
      matchDuration: 75,
      status: "ONGOING",
      featured: false,
      rules: "Best of 3 sets, 25-point sets (15 in the decider). Round robin; top four advance to semi-finals.",
      eligibility: "Open to all enrolled students. Teams of 6–9 players.",
      tieBreakRules: "Sets won, then point ratio.",
      schedulePublishedAt: daysFromNow(-3),
    },
  });

  const cricket = await prisma.event.create({
    data: {
      slug: "cricket-cup",
      name: "Cricket Cup",
      description:
        "Eight teams, floodlights, and a whole lot of noise. The shortest format on campus returns.",
      category: "SPORT",
      sport: "Cricket",
      format: "SINGLE_ELIMINATION",
      participantType: "TEAM",
      teamMinSize: 11,
      teamMaxSize: 15,
      maxCapacity: 8,
      imageUrl: "/images/events/cricket.jpg",
      venueId: mainArena.id,
      registrationOpen: daysFromNow(-12),
      registrationClose: daysFromNow(2),
      startDate: daysFromNow(5, 8),
      endDate: daysFromNow(8, 18),
      matchDuration: 180,
      status: "PUBLISHED",
      featured: true,
      rules: "T20 format. 11-a-side. Purple cards for slow over rates. Knockout from round one.",
      eligibility: "Open to all enrolled students. Squad size 11–15.",
      tieBreakRules: "Super over.",
    },
  });

  const badminton = await prisma.event.create({
    data: {
      slug: "badminton-open",
      name: "Badminton Open",
      description:
        "Singles badminton at full speed. Eight players, one court, zero margin for error.",
      category: "SPORT",
      sport: "Badminton",
      format: "SINGLE_ELIMINATION",
      participantType: "INDIVIDUAL",
      maxCapacity: 8,
      imageUrl: "/images/events/badminton.jpg",
      venueId: indoorHall.id,
      registrationOpen: daysFromNow(-18),
      registrationClose: daysFromNow(-4),
      startDate: daysFromNow(-1, 12),
      endDate: daysFromNow(3, 18),
      matchDuration: 45,
      status: "ONGOING",
      featured: true,
      rules: "Best of 3 games to 21 points. Knockout singles. Standard BWF service rules.",
      eligibility: "Individual event. Open to all enrolled students.",
      tieBreakRules: "Extended play to 30 points.",
      schedulePublishedAt: daysFromNow(-3),
    },
  });

  const tableTennis = await prisma.event.create({
    data: {
      slug: "table-tennis-open",
      name: "Table Tennis Open",
      description:
        "Fast hands, sharper reflexes. A straight knockout for the quickest players on campus.",
      category: "SPORT",
      sport: "Table Tennis",
      format: "SINGLE_ELIMINATION",
      participantType: "INDIVIDUAL",
      maxCapacity: 16,
      imageUrl: "/images/events/table-tennis.jpg",
      venueId: indoorHall.id,
      registrationOpen: daysFromNow(-10),
      registrationClose: daysFromNow(3),
      startDate: daysFromNow(6, 10),
      endDate: daysFromNow(7, 17),
      matchDuration: 45,
      status: "PUBLISHED",
      featured: false,
      rules: "Best of 5 games to 11 points. Knockout singles. ITTF service rules.",
      eligibility: "Individual event. Open to all enrolled students.",
      tieBreakRules: "Golden point at 10–10.",
    },
  });

  const chess = await prisma.event.create({
    data: {
      slug: "chess-classic",
      name: "Chess Classic",
      description:
        "Six minds, fifteen games, one classic. The quietest and most brutal event of the week.",
      category: "SPORT",
      sport: "Chess",
      format: "ROUND_ROBIN",
      participantType: "INDIVIDUAL",
      maxCapacity: 6,
      imageUrl: "/images/events/chess.jpg",
      venueId: indoorHall.id,
      registrationOpen: daysFromNow(-25),
      registrationClose: daysFromNow(-10),
      startDate: daysFromNow(-6, 10),
      endDate: daysFromNow(-1, 18),
      matchDuration: 90,
      status: "COMPLETED",
      featured: true,
      rules: "FIDE rapid rules. 15+10 time control. Round robin; every player faces every other player once.",
      eligibility: "Individual event. Open to all enrolled students.",
      tieBreakRules: "Head-to-head, then number of wins.",
      schedulePublishedAt: daysFromNow(-9),
    },
  });

  const valorant = await prisma.event.create({
    data: {
      slug: "valorant-clash",
      name: "Valorant Clash",
      description:
        "Eight squads enter the server. One leaves with the trophy. The campus esports arena goes loud.",
      category: "ESPORTS",
      sport: "Valorant",
      format: "SINGLE_ELIMINATION",
      participantType: "TEAM",
      teamMinSize: 5,
      teamMaxSize: 6,
      maxCapacity: 8,
      imageUrl: "/images/events/valorant.jpg",
      venueId: esportsLab.id,
      registrationOpen: daysFromNow(-20),
      registrationClose: daysFromNow(-5),
      startDate: daysFromNow(-2, 14),
      endDate: daysFromNow(3, 21),
      matchDuration: 75,
      status: "ONGOING",
      featured: true,
      rules: "Best of 3, standard competitive ruleset. One substitute per team. Server details shared 30 minutes before match.",
      eligibility: "Open to enrolled students. Teams of 5–6 (one substitute).",
      tieBreakRules: "Overtime in 2-win increments.",
      schedulePublishedAt: daysFromNow(-4),
    },
  });

  const pubg = await prisma.event.create({
    data: {
      slug: "pubg-mobile-battle",
      name: "PUBG Mobile Battle",
      description:
        "Squads drop in. Points decide everything. Survival is only half the story.",
      category: "ESPORTS",
      sport: "PUBG Mobile",
      format: "ROUND_ROBIN",
      participantType: "TEAM",
      teamMinSize: 4,
      teamMaxSize: 5,
      maxCapacity: 8,
      imageUrl: "/images/events/pubg.jpg",
      venueId: esportsLab.id,
      registrationOpen: daysFromNow(-8),
      registrationClose: daysFromNow(4),
      startDate: daysFromNow(7, 16),
      endDate: daysFromNow(7, 22),
      matchDuration: 30,
      status: "PUBLISHED",
      featured: false,
      rules: "Four matches, points-based. Placement points + elimination points. No emulators. Full squads of 4 (plus 1 substitute).",
      eligibility: "Open to enrolled students. Squads of 4–5.",
      tieBreakRules: "Total eliminations, then best placement.",
    },
  });

  const eafc = await prisma.event.create({
    data: {
      slug: "ea-sports-fc-cup",
      name: "EA SPORTS FC Cup",
      description:
        "1v1 on the virtual pitch. Quick fingers, cooler heads, and a whole lot of goals.",
      category: "ESPORTS",
      sport: "EA SPORTS FC",
      format: "SINGLE_ELIMINATION",
      participantType: "INDIVIDUAL",
      maxCapacity: 16,
      imageUrl: "/images/events/eafc.jpg",
      venueId: esportsLab.id,
      registrationOpen: daysFromNow(-8),
      registrationClose: daysFromNow(4),
      startDate: daysFromNow(8, 15),
      endDate: daysFromNow(8, 21),
      matchDuration: 30,
      status: "PUBLISHED",
      featured: false,
      rules: "1v1, 6-minute halves, Legendary difficulty. Knockout format. No custom tactics glitches.",
      eligibility: "Individual event. Open to all enrolled students.",
      tieBreakRules: "Extra time, then penalties.",
    },
  });

  void eventInclude;

  console.log("Assigning coordinators…");
  await prisma.eventCoordinator.createMany({
    data: [
      { eventId: football.id, userId: coordinator.id },
      { eventId: basketball.id, userId: coordinator.id },
      { eventId: badminton.id, userId: coordinator.id },
    ],
  });

  console.log("Creating teams…");
  const footballNames = [
    "Crimson Titans", "Royal Strikers", "Thunder Wolves", "Iron Eagles",
    "Night Hawks", "Blaze United", "Storm Riders", "Golden Boots",
  ];
  const basketballNames = [
    "Court Kings", "Slam Dunkers", "Neon Hoops", "Rim Reapers",
    "Fast Breakers", "Sky Hookers",
  ];
  const volleyballNames = [
    "Net Ninjas", "Spike Force", "Block Party", "Ace Attic", "Rally Rebels", "Court Storm",
  ];
  const cricketNames = [
    "Six Shooters", "Boundary Blasters", "Willow Warriors", "Pitch Pirates",
    "Cover Drive", "Yorker Kings", "Spin Wizards", "Stump Stars",
  ];
  const valorantNames = [
    "Phantom Five", "Neon Vipers", "Zero Ping", "Clutch Gods",
    "Ace Protocol", "Shadow Stack", "Radiant Rush", "Spike Syndicate",
  ];
  const pubgNames = [
    "Chicken Dinner", "Zone Runners", "Drop Zone", "Blue Circle",
    "Sanhok Squad", "Airdrop Aces", "Erangel Elite", "Loot Goblins",
  ];

  async function seedTeams(
    eventId: string,
    names: string[],
    size: number,
    offset: number
  ) {
    const created = [];
    for (let index = 0; index < names.length; index += 1) {
      const roster = Array.from(
        { length: size },
        (_, memberIndex) => students[(offset + index * size + memberIndex) % students.length]
      );
      const team = await prisma.team.create({
        data: {
          name: names[index],
          eventId,
          captainId: roster[0].id,
          status: "CONFIRMED",
          members: {
            create: roster.map((student, memberIndex) => ({
              studentId: student.id,
              role: memberIndex === 0 ? "CAPTAIN" : "MEMBER",
            })),
          },
        },
      });
      await prisma.registration.create({
        data: { eventId, teamId: team.id, status: "CONFIRMED" },
      });
      created.push({ id: team.id, name: team.name });
    }
    return created;
  }

  const footballTeams = await seedTeams(football.id, footballNames, 7, 0);
  const basketballTeams = await seedTeams(basketball.id, basketballNames, 5, 6);
  const volleyballTeams = await seedTeams(volleyball.id, volleyballNames, 6, 12);
  const cricketTeams = await seedTeams(cricket.id, cricketNames, 11, 18);
  const valorantTeams = await seedTeams(valorant.id, valorantNames, 5, 24);
  const pubgTeams = await seedTeams(pubg.id, pubgNames, 4, 30);

  console.log("Registering individual competitors…");
  async function registerIndividuals(eventId: string, start: number, count: number) {
    const selected = [];
    for (let index = 0; index < count; index += 1) {
      const student = students[(start + index) % students.length];
      selected.push({ id: student.id, name: student.fullName });
      await prisma.registration.create({
        data: { eventId, studentId: student.id, status: "CONFIRMED" },
      });
    }
    return selected;
  }

  const badmintonPlayers = await registerIndividuals(badminton.id, 1, 8);
  await registerIndividuals(tableTennis.id, 9, 12);
  const chessPlayers = await registerIndividuals(chess.id, 17, 6);
  await registerIndividuals(eafc.id, 23, 12);

  console.log("Generating fixtures and results…");
  await createKnockout(
    {
      id: football.id,
      slug: football.slug,
      sport: football.sport,
      startDate: football.startDate,
      matchDuration: football.matchDuration,
      venueId: football.venueId,
    },
    footballTeams.map((t) => ({ kind: "team" as const, id: t.id, name: t.name })),
    {
      completeRounds: 1,
      liveMatchNumbers: [6],
      scorekeeperId: scorekeeper.id,
      statusForFixture: (fixture) => {
        if (fixture.round === 1) return "COMPLETED";
        if (fixture.matchNumber === 6) return "LIVE";
        return "SCHEDULED";
      },
    }
  );

  await createKnockout(
    {
      id: valorant.id,
      slug: valorant.slug,
      sport: valorant.sport,
      startDate: valorant.startDate,
      matchDuration: valorant.matchDuration,
      venueId: valorant.venueId,
    },
    valorantTeams.map((t) => ({ kind: "team" as const, id: t.id, name: t.name })),
    {
      completeRounds: 1,
      scorekeeperId: scorekeeper.id,
    }
  );

  await createKnockout(
    {
      id: badminton.id,
      slug: badminton.slug,
      sport: badminton.sport,
      startDate: badminton.startDate,
      matchDuration: badminton.matchDuration,
      venueId: badminton.venueId,
    },
    badmintonPlayers.map((p) => ({ kind: "student" as const, id: p.id, name: p.name })),
    {
      completeRounds: 1,
      scorekeeperId: scorekeeper.id,
    }
  );

  await createRoundRobin(
    {
      id: basketball.id,
      slug: basketball.slug,
      sport: basketball.sport,
      startDate: basketball.startDate,
      matchDuration: basketball.matchDuration,
      venueId: basketball.venueId,
    },
    basketballTeams.map((t) => ({ kind: "team" as const, id: t.id, name: t.name })),
    { completedCount: 8, liveIndex: 9, scorekeeperId: scorekeeper.id }
  );

  await createRoundRobin(
    {
      id: volleyball.id,
      slug: volleyball.slug,
      sport: volleyball.sport,
      startDate: volleyball.startDate,
      matchDuration: volleyball.matchDuration,
      venueId: volleyball.venueId,
    },
    volleyballTeams.map((t) => ({ kind: "team" as const, id: t.id, name: t.name })),
    { completedCount: 4, scorekeeperId: scorekeeper.id }
  );

  await createRoundRobin(
    {
      id: chess.id,
      slug: chess.slug,
      sport: chess.sport,
      startDate: chess.startDate,
      matchDuration: chess.matchDuration,
      venueId: chess.venueId,
    },
    chessPlayers.map((p) => ({ kind: "student" as const, id: p.id, name: p.name })),
    { completedCount: 15, allCompleted: true, scorekeeperId: scorekeeper.id }
  );

  void cricketTeams;
  void pubgTeams;

  console.log("Creating conflict records…");
  const basketballMatches = await prisma.match.findMany({
    where: { eventId: basketball.id, scheduledAt: { not: null } },
    include: {
      participants: {
        include: { team: { include: { members: true } } },
      },
    },
    orderBy: { matchNumber: "asc" },
  });

  // Find a team that appears in two upcoming matches and flag a venue clash.
  let conflictCreated = false;
  for (let i = 0; i < basketballMatches.length && !conflictCreated; i += 1) {
    for (let j = i + 1; j < basketballMatches.length; j += 1) {
      const first = basketballMatches[i];
      const second = basketballMatches[j];
      if (first.status === "COMPLETED" || second.status === "COMPLETED") continue;
      const firstTeams = first.participants.map((p) => p.teamId).filter(Boolean);
      const secondTeams = second.participants.map((p) => p.teamId).filter(Boolean);
      const shared = firstTeams.find((id) => secondTeams.includes(id));
      if (shared) {
        const team = await prisma.team.findUnique({ where: { id: shared } });
        await prisma.conflictRecord.create({
          data: {
            eventId: basketball.id,
            matchId: first.id,
            otherMatchId: second.id,
            type: "TEAM_DOUBLE_BOOKING",
            severity: "HARD",
            message: `${team?.name ?? "A team"} is scheduled in two overlapping basketball matches (R${first.round} M${first.matchNumber} and R${second.round} M${second.matchNumber}). Reschedule one fixture before publishing.`,
          },
        });
        conflictCreated = true;
        break;
      }
    }
  }

  console.log("Creating notifications and audit trail…");
  await prisma.notification.createMany({
    data: [
      {
        userId: admin.id,
        title: "Football schedule published",
        message: "The Football Championship schedule is live. 7 fixtures across 3 rounds.",
        link: `/admin/events/${football.id}`,
      },
      {
        userId: organizer.id,
        title: "Scheduling conflict detected",
        message: "Basketball League has unresolved team double-booking conflicts.",
        link: "/admin/schedule",
      },
      {
        userId: scorekeeper.id,
        title: "Matches assigned today",
        message: "You have live matches to score in Football, Basketball, and Badminton.",
        link: "/admin/matches",
      },
      {
        userId: coordinator.id,
        title: "You are coordinating 3 events",
        message: "Football Championship, Basketball League, and Badminton Open are assigned to you.",
        link: "/admin",
      },
    ],
  });

  await prisma.auditLog.createMany({
    data: [
      {
        userId: admin.id,
        action: "event.create",
        entity: "Event",
        entityId: football.id,
        newValue: JSON.stringify({ name: football.name, status: "ONGOING" }),
      },
      {
        userId: organizer.id,
        action: "fixtures.generate",
        entity: "Event",
        entityId: valorant.id,
        newValue: JSON.stringify({ format: "SINGLE_ELIMINATION", matches: 7 }),
      },
      {
        userId: organizer.id,
        action: "schedule.publish",
        entity: "Event",
        entityId: football.id,
        newValue: JSON.stringify({ schedulePublishedAt: football.schedulePublishedAt }),
      },
      {
        userId: scorekeeper.id,
        action: "result.submit",
        entity: "Match",
        newValue: JSON.stringify({ event: "Football", note: "Round 1 results submitted" }),
      },
      {
        userId: admin.id,
        action: "students.import",
        entity: "Student",
        newValue: JSON.stringify({ imported: 48, skipped: 0 }),
      },
    ],
  });

  const counts = {
    students: await prisma.student.count(),
    events: await prisma.event.count(),
    teams: await prisma.team.count(),
    registrations: await prisma.registration.count(),
    matches: await prisma.match.count(),
  };

  console.log("Seed complete:", counts);
  console.log(
    "Staff accounts created: admin@astra.arena, organizer@astra.arena, coordinator@astra.arena, scorekeeper@astra.arena"
  );
  void mainArena;
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
