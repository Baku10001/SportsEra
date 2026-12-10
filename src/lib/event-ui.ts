import { EVENT_STATUS_LABELS } from "@/lib/constants";

export type RegistrationState = {
  label: string;
  tone: "open" | "closed" | "live" | "done" | "soon" | "neutral";
};

const TONE_CLASS: Record<RegistrationState["tone"], string> = {
  open: "badge-green",
  closed: "badge",
  live: "badge-live",
  done: "badge-purple",
  soon: "badge-orange",
  neutral: "badge",
};

export function registrationState(event: {
  status: string;
  registrationOpen: Date | string;
  registrationClose: Date | string;
}): RegistrationState {
  const now = new Date();
  const open = new Date(event.registrationOpen);
  const close = new Date(event.registrationClose);

  if (event.status === "COMPLETED") return { label: "Completed", tone: "done" };
  if (event.status === "CANCELLED") return { label: "Cancelled", tone: "neutral" };
  if (event.status === "ARCHIVED") return { label: "Archived", tone: "neutral" };
  if (event.status === "DRAFT") return { label: "Draft", tone: "neutral" };
  if (event.status === "ONGOING") return { label: "In progress", tone: "live" };
  if (event.status === "PUBLISHED") {
    if (now < open) return { label: "Registration soon", tone: "soon" };
    if (now <= close) return { label: "Registration open", tone: "open" };
    return { label: "Registration closed", tone: "closed" };
  }
  return { label: EVENT_STATUS_LABELS[event.status] ?? event.status, tone: "neutral" };
}

export function registrationBadgeClass(state: RegistrationState): string {
  return TONE_CLASS[state.tone];
}

export function eventTypeLabel(event: {
  participantType: string;
  teamMinSize: number | null;
  teamMaxSize: number | null;
}): string {
  if (event.participantType === "TEAM") {
    if (event.teamMinSize && event.teamMaxSize) {
      return `Team · ${event.teamMinSize}–${event.teamMaxSize} players`;
    }
    return "Team event";
  }
  return "Individual event";
}
