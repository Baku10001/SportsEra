export type PublicMatch = {
  id: string;
  eventId: string;
  eventName: string;
  eventSlug: string;
  sport: string;
  category: string;
  status: string;
  homeName: string;
  awayName: string;
  homeScore: number | null;
  awayScore: number | null;
  winnerSide: string | null;
  venue: string | null;
  scheduledAt: string | null;
  round: number;
  matchNumber: number;
};

export type LivePayload = {
  live: PublicMatch[];
  upcoming: PublicMatch[];
  updatedAt: string;
};

export type PublicEventCard = {
  id: string;
  slug: string;
  name: string;
  sport: string;
  category: string;
  status: string;
  participantType: string;
  teamMinSize: number | null;
  teamMaxSize: number | null;
  startDate: Date;
  endDate: Date;
  registrationOpen: Date;
  registrationClose: Date;
  imageUrl: string | null;
  registrationCount: number;
  teamCount: number;
};
