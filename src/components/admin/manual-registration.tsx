"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, X } from "lucide-react";
import { toast } from "sonner";

import {
  createRegistrationAction,
  type RegistrationActionState,
} from "@/actions/admin/registrations";
import { SubmitButton } from "@/components/ui/submit-button";
import { Field, Input, Select } from "@/components/ui/field";

const initialState: RegistrationActionState = {};

export type ManualEventOption = {
  id: string;
  name: string;
  participantType: string;
  status: string;
};

export function ManualRegistrationForm({
  events,
  students,
  teams,
}: {
  events: ManualEventOption[];
  students: Array<{ id: string; fullName: string; studentId: string }>;
  teams: Array<{ id: string; name: string; eventId: string }>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(createRegistrationAction, initialState);
  const [eventId, setEventId] = useState(events[0]?.id ?? "");

  const event = events.find((item) => item.id === eventId);
  const isTeam = event?.participantType === "TEAM";
  const eventTeams = teams.filter((team) => team.eventId === eventId);

  useEffect(() => {
    if (state.ok) {
      toast.success("Registration added", { description: state.message });
      router.refresh();
    } else if (state.error) {
      toast.error("Could not add registration", { description: state.error });
    }
  }, [state, router]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-xs font-extrabold text-white transition hover:bg-charcoal"
      >
        <UserPlus className="size-3.5" /> Manual entry
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-3 backdrop-blur-sm sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add manual registration"
        className="w-full max-w-lg rounded-[18px] border border-ink/10 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-ink/8 px-5 py-4">
          <div>
            <h2 className="text-sm font-extrabold text-ink">Add manual entry</h2>
            <p className="mt-0.5 text-[0.62rem] text-muted">
              Register an eligible student or a confirmed squad directly.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="flex size-8 items-center justify-center rounded-full border border-ink/10 text-muted hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>

        <form action={formAction} className="space-y-4 p-5">
          <Field label="Event" htmlFor="manual-eventId" error={state.fieldErrors?.eventId}>
            <Select
              id="manual-eventId"
              name="eventId"
              value={eventId}
              onChange={(changeEvent) => setEventId(changeEvent.target.value)}
            >
              {events.length === 0 && <option value="">No open events</option>}
              {events.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.participantType === "TEAM" ? "Team" : "Individual"}
                </option>
              ))}
            </Select>
          </Field>

          {isTeam ? (
            <Field label="Team" htmlFor="manual-teamId" error={state.fieldErrors?.teamId}>
              <Select id="manual-teamId" name="teamId" defaultValue="">
                <option value="">
                  {eventTeams.length === 0 ? "No teams available for this event" : "Choose a team…"}
                </option>
                {eventTeams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <Field label="Student" htmlFor="manual-studentId" error={state.fieldErrors?.studentId}>
              <Select id="manual-studentId" name="studentId" defaultValue="">
                <option value="">Choose a student…</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.fullName} · {student.studentId}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <Field label="Draw seed" htmlFor="manual-seed" hint="Optional">
            <Input
              id="manual-seed"
              name="seed"
              type="number"
              min={1}
              max={512}
              placeholder="e.g. 1"
            />
          </Field>

          {state.error && (
            <p className="rounded-lg border border-red/20 bg-red/5 px-3.5 py-2.5 text-xs font-semibold text-red">
              {state.error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-10 items-center rounded-full border border-ink/12 px-4 text-xs font-extrabold text-ink"
            >
              Cancel
            </button>
            <SubmitButton pendingLabel="Adding…" disabled={!eventId}>
              <UserPlus className="size-4" /> Add entry
            </SubmitButton>
          </div>
        </form>
      </div>
    </div>
  );
}
