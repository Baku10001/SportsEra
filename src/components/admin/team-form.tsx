"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { ArrowRight, Save, Search, ShieldCheck, UserRound, Users } from "lucide-react";
import { toast } from "sonner";

import {
  createTeamAction,
  updateTeamAction,
  type TeamActionState,
} from "@/actions/admin/teams";
import { SubmitButton } from "@/components/ui/submit-button";
import { Field, Input, Select } from "@/components/ui/field";
import { cn, initials } from "@/lib/utils";

const initialState: TeamActionState = {};

export type TeamFormStudent = {
  id: string;
  fullName: string;
  studentId: string;
  department: string | null;
  eligibility: string;
};

export type TeamFormTeam = {
  id: string;
  name: string;
  eventId: string;
  status: string;
  captainId: string | null;
  memberIds: string[];
};

export function TeamForm({
  mode,
  team,
  events,
  students,
}: {
  mode: "create" | "update";
  team?: TeamFormTeam;
  events: Array<{ id: string; name: string }>;
  students: TeamFormStudent[];
}) {
  const [state, formAction] = useActionState(
    mode === "create" ? createTeamAction : updateTeamAction,
    initialState
  );
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(
    new Set(team?.memberIds ?? [])
  );
  const [captainId, setCaptainId] = useState(team?.captainId ?? "");
  const [status, setStatus] = useState(team?.status ?? "CONFIRMED");

  useEffect(() => {
    if (state.ok) toast.success("Team saved", { description: state.message });
    else if (state.error) toast.error("Could not save team", { description: state.error });
  }, [state]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return students;
    return students.filter(
      (student) =>
        student.fullName.toLowerCase().includes(needle) ||
        student.studentId.toLowerCase().includes(needle) ||
        (student.department ?? "").toLowerCase().includes(needle)
    );
  }, [students, query]);

  const toggle = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
        if (captainId === id) setCaptainId("");
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const chooseCaptain = (id: string) => {
    setCaptainId(id);
    if (id && !selected.has(id)) {
      setSelected((current) => new Set(current).add(id));
    }
  };

  const selectedStudents = students.filter((student) => selected.has(student.id));

  return (
    <form action={formAction} className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
      {team && <input type="hidden" name="teamId" value={team.id} />}
      {selectedStudents.map((student) => (
        <input key={student.id} type="hidden" name="memberIds" value={student.id} />
      ))}

      <section className="rounded-[14px] border border-ink/8 bg-white">
        <div className="flex items-start gap-3 border-b border-ink/7 px-5 py-4">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-purple/8 text-purple">
            <UserRound className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-extrabold text-ink">Team identity</h2>
            <p className="mt-0.5 text-[0.62rem] leading-relaxed text-muted">
              The name and event this squad competes under.
            </p>
          </div>
        </div>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Team name" htmlFor="name" error={state.fieldErrors?.name}>
            <Input
              id="name"
              name="name"
              defaultValue={team?.name}
              placeholder="Thunder Strikers"
              required
              maxLength={60}
            />
          </Field>
          <Field label="Event" htmlFor="eventId" error={state.fieldErrors?.eventId}>
            {team ? (
              <>
                <input type="hidden" name="eventId" value={team.eventId} />
                <div className="flex h-11 items-center rounded-[10px] border border-ink/12 bg-paper px-3.5 text-sm font-semibold text-ink/70">
                  {events.find((event) => event.id === team.eventId)?.name ?? "Event"}
                </div>
              </>
            ) : (
              <Select id="eventId" name="eventId" defaultValue={events[0]?.id ?? ""} required>
                {events.length === 0 && <option value="">No team events available</option>}
                {events.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Team captain" htmlFor="captainId" hint="Auto-added to roster">
            <Select
              id="captainId"
              name="captainId"
              value={captainId}
              onChange={(changeEvent) => chooseCaptain(changeEvent.target.value)}
            >
              <option value="">No captain assigned</option>
              {students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.fullName} · {student.studentId}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Entry status" htmlFor="status">
            <Select
              id="status"
              name="status"
              value={status}
              onChange={(changeEvent) => setStatus(changeEvent.target.value)}
            >
              <option value="CONFIRMED">Confirmed — in the draw</option>
              <option value="REGISTERED">Registered — pending confirmation</option>
              <option value="WITHDRAWN">Withdrawn</option>
              <option value="DISQUALIFIED">Disqualified</option>
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <div className="flex items-start gap-2 rounded-lg border border-purple/15 bg-purple/[0.04] px-3.5 py-3 text-[0.66rem] leading-relaxed text-ink/60">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-purple" />
              Only eligible, active students can be added. A student can represent
              one team per event — duplicates are blocked server-side.
              {status === "CONFIRMED" && (
                <span className="font-bold text-ink/70">
                  {" "}
                  Confirming creates a confirmed registration.
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[14px] border border-ink/8 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/7 px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-purple/8 text-purple">
              <Users className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-ink">Roster</h2>
              <p className="mt-0.5 text-[0.62rem] leading-relaxed text-muted">
                {selected.size} selected · captain included
              </p>
            </div>
          </div>
          <span className="rounded-full bg-paper px-3 py-1 font-mono text-[0.55rem] font-bold uppercase tracking-[0.1em] text-muted">
            {selected.size} players
          </span>
        </div>

        <div className="border-b border-ink/7 p-4">
          <label className="relative block">
            <span className="sr-only">Search eligible students</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(changeEvent) => setQuery(changeEvent.target.value)}
              placeholder="Search by name, student ID or department…"
              className="h-10 w-full rounded-lg border border-ink/12 bg-paper pl-9 pr-3 text-xs font-medium outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
            />
          </label>
        </div>

        <div className="thin-scrollbar max-h-[420px] divide-y divide-ink/6 overflow-y-auto">
          {filtered.map((student) => {
            const checked = selected.has(student.id);
            return (
              <label
                key={student.id}
                className={cn(
                  "flex cursor-pointer items-center gap-3 px-4 py-2.5 transition",
                  checked ? "bg-purple/[0.035]" : "hover:bg-paper"
                )}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(student.id)}
                  className="size-4 rounded border-ink/20 accent-purple"
                />
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink/5 text-[0.55rem] font-extrabold text-ink/60">
                  {initials(student.fullName)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-extrabold text-ink">
                    {student.fullName}
                    {captainId === student.id && (
                      <span className="ml-1.5 rounded-full bg-orange/10 px-1.5 py-0.5 text-[0.5rem] font-extrabold uppercase tracking-[0.08em] text-[#b3510f]">
                        Captain
                      </span>
                    )}
                  </span>
                  <span className="block truncate font-mono text-[0.55rem] text-muted">
                    {student.studentId}
                    {student.department ? ` · ${student.department}` : ""}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={(clickEvent) => {
                    clickEvent.preventDefault();
                    chooseCaptain(student.id);
                  }}
                  className="shrink-0 rounded-full border border-ink/10 px-2 py-1 text-[0.5rem] font-extrabold uppercase tracking-[0.08em] text-muted transition hover:border-purple hover:text-purple"
                >
                  {captainId === student.id ? "Captain" : "Set captain"}
                </button>
              </label>
            );
          })}
          {filtered.length === 0 && (
            <p className="px-4 py-8 text-center text-xs text-muted">
              No eligible students match that search.
            </p>
          )}
        </div>

        <div className="space-y-3 border-t border-ink/7 p-4">
          {state.error && (
            <p
              role="alert"
              className="rounded-lg border border-red/20 bg-red/5 px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-red"
            >
              {state.error}
            </p>
          )}
          <SubmitButton className="w-full" pendingLabel="Saving team…">
            {mode === "create" ? (
              <>
                Create team <ArrowRight className="size-4" />
              </>
            ) : (
              <>
                <Save className="size-4" /> Save team
              </>
            )}
          </SubmitButton>
          <p className="text-center text-[0.6rem] leading-relaxed text-muted">
            Roster changes are audit-logged. Confirmed teams can be drawn into brackets.
          </p>
        </div>
      </section>
    </form>
  );
}
