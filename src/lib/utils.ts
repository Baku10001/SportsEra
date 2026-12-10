import clsx, { type ClassValue } from "clsx";

import { EVENT_STATUS_LABELS } from "@/lib/constants";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export type RegistrationState = {
  open: boolean;
  label: string;
  tone: "open" | "soon" | "closed" | "draft" | "live" | "done";
};

export function registrationState(event: {
  status: string;
  registrationOpen: Date | string;
  registrationClose: Date | string;
}): RegistrationState {
  const now = Date.now();
  const opens = new Date(event.registrationOpen).getTime();
  const closes = new Date(event.registrationClose).getTime();

  if (event.status === "DRAFT") {
    return { open: false, label: "Draft event", tone: "draft" };
  }
  if (event.status === "CANCELLED" || event.status === "ARCHIVED") {
    return { open: false, label: EVENT_STATUS_LABELS[event.status], tone: "closed" };
  }
  if (event.status === "COMPLETED") {
    return { open: false, label: "Completed", tone: "done" };
  }
  if (now < opens) {
    return { open: false, label: "Registration soon", tone: "soon" };
  }
  if (now > closes || event.status === "ONGOING") {
    return { open: false, label: "Registration closed", tone: "closed" };
  }
  return { open: true, label: "Registration open", tone: "open" };
}

export function publicEventStatus(event: {
  status: string;
  startDate: Date | string;
  endDate: Date | string;
}): { label: string; tone: string } {
  const now = Date.now();
  const start = new Date(event.startDate).getTime();
  const end = new Date(event.endDate).getTime();
  if (["DRAFT", "CANCELLED", "ARCHIVED", "COMPLETED"].includes(event.status)) {
    return {
      label: EVENT_STATUS_LABELS[event.status] ?? event.status,
      tone: event.status,
    };
  }
  if (now >= start && now <= end) {
    return { label: "Happening now", tone: "ONGOING" };
  }
  if (now < start) {
    return { label: "Upcoming", tone: "PUBLISHED" };
  }
  return { label: "Awaiting results", tone: "PENDING" };
}

export function roundName(totalRounds: number, round: number): string {
  const fromEnd = totalRounds - round;
  if (fromEnd === 0) return "Final";
  if (fromEnd === 1) return "Semi-finals";
  if (fromEnd === 2) return "Quarter-finals";
  if (fromEnd === 3) return "Round of 16";
  return `Round ${round}`;
}

export function matchLabel(match: {
  round: number;
  matchNumber: number;
  eventName?: string;
}): string {
  return `${match.eventName ? `${match.eventName} · ` : ""}R${match.round} M${match.matchNumber}`;
}

export function pct(value: number, total: number): number {
  if (!total) return 0;
  return Math.round((value / total) * 100);
}

export function safeNextPath(value: string | undefined | null, fallback = "/admin") {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  return value;
}

export function parseCsvList(value: string | null | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function dayKey(date: Date | string): string {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}
