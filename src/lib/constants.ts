export const ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  ORGANIZER: "ORGANIZER",
  COORDINATOR: "COORDINATOR",
  SCOREKEEPER: "SCOREKEEPER",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  ORGANIZER: "Tournament Organizer",
  COORDINATOR: "Event Coordinator",
  SCOREKEEPER: "Scorekeeper",
};

export const ADMIN_ROLES: string[] = [
  ROLES.SUPER_ADMIN,
  ROLES.ORGANIZER,
  ROLES.COORDINATOR,
];

export const EVENT_STATUSES = [
  "DRAFT",
  "PUBLISHED",
  "ONGOING",
  "COMPLETED",
  "CANCELLED",
  "ARCHIVED",
] as const;

export const EVENT_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Registration open",
  ONGOING: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  ARCHIVED: "Archived",
};

export const MATCH_STATUS_LABELS: Record<string, string> = {
  SCHEDULED: "Scheduled",
  LIVE: "Live",
  COMPLETED: "Final",
  CANCELLED: "Cancelled",
  DISPUTED: "Disputed",
  BYE: "Bye",
};

export const REGISTRATION_STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

export const FORMAT_LABELS: Record<string, string> = {
  SINGLE_ELIMINATION: "Single elimination",
  ROUND_ROBIN: "Round robin",
};

export const CATEGORY_LABELS: Record<string, string> = {
  SPORT: "Sport",
  ESPORTS: "Esports",
};

export type SportMeta = {
  key: string;
  label: string;
  emoji: string;
  image: string;
  accent: string;
  gradient: string;
};

const sportMetaList: SportMeta[] = [
  {
    key: "football",
    label: "Football",
    emoji: "⚽",
    image: "/images/events/football.jpg",
    accent: "#E52D55",
    gradient: "linear-gradient(135deg,#3d0714 0%,#E52D55 55%,#F47727 100%)",
  },
  {
    key: "basketball",
    label: "Basketball",
    emoji: "🏀",
    image: "/images/events/basketball.jpg",
    accent: "#F47727",
    gradient: "linear-gradient(135deg,#2a0d02 0%,#F47727 60%,#E52D55 100%)",
  },
  {
    key: "volleyball",
    label: "Volleyball",
    emoji: "🏐",
    image: "/images/events/volleyball.jpg",
    accent: "#159B60",
    gradient: "linear-gradient(135deg,#03271a 0%,#159B60 60%,#8BBF3A 100%)",
  },
  {
    key: "cricket",
    label: "Cricket",
    emoji: "🏏",
    image: "/images/events/cricket.jpg",
    accent: "#8B5CF6",
    gradient: "linear-gradient(135deg,#1b0838 0%,#6415B8 60%,#8B5CF6 100%)",
  },
  {
    key: "badminton",
    label: "Badminton",
    emoji: "🏸",
    image: "/images/events/badminton.jpg",
    accent: "#159B60",
    gradient: "linear-gradient(135deg,#07271c 0%,#159B60 55%,#54C6A0 100%)",
  },
  {
    key: "table-tennis",
    label: "Table Tennis",
    emoji: "🏓",
    image: "/images/events/table-tennis.jpg",
    accent: "#E52D55",
    gradient: "linear-gradient(135deg,#2d0612 0%,#E52D55 60%,#F47727 100%)",
  },
  {
    key: "chess",
    label: "Chess",
    emoji: "♟️",
    image: "/images/events/chess.jpg",
    accent: "#92929B",
    gradient: "linear-gradient(135deg,#0b0b0f 0%,#3a3a46 55%,#92929B 100%)",
  },
  {
    key: "valorant",
    label: "Valorant",
    emoji: "🎯",
    image: "/images/events/valorant.jpg",
    accent: "#E52D55",
    gradient: "linear-gradient(135deg,#16041f 0%,#6415B8 50%,#E52D55 100%)",
  },
  {
    key: "pubg-mobile",
    label: "PUBG Mobile",
    emoji: "🪖",
    image: "/images/events/pubg.jpg",
    accent: "#F47727",
    gradient: "linear-gradient(135deg,#1b1304 0%,#F47727 55%,#E52D55 100%)",
  },
  {
    key: "ea-sports-fc",
    label: "EA SPORTS FC",
    emoji: "🎮",
    image: "/images/events/eafc.jpg",
    accent: "#8B5CF6",
    gradient: "linear-gradient(135deg,#0b0620 0%,#8B5CF6 55%,#6415B8 100%)",
  },
];

export function sportKey(sport: string): string {
  return sport
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function getSportMeta(sport: string): SportMeta {
  const key = sportKey(sport);
  return (
    sportMetaList.find((meta) => meta.key === key) ?? {
      key,
      label: sport,
      emoji: "🏆",
      image: "/images/events/championship.jpg",
      accent: "#8B5CF6",
      gradient: "linear-gradient(135deg,#1a0b2e 0%,#6415B8 60%,#8B5CF6 100%)",
    }
  );
}

export const SPORTS = sportMetaList.map((s) => s.label);

export const DEPARTMENTS = [
  "Computer Science",
  "Information Technology",
  "Electronics",
  "Electrical",
  "Mechanical",
  "Civil",
  "Management",
  "Design",
];

export const COURSES = [
  "B.Tech CSE",
  "B.Tech IT",
  "B.Tech ECE",
  "B.Tech EE",
  "B.Tech ME",
  "B.Tech CE",
  "BBA",
  "B.Des",
];

export const SEMESTERS = ["1", "2", "3", "4", "5", "6", "7", "8"];
