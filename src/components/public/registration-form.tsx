"use client";

import { useActionState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  LockKeyhole,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import {
  registerIndividualAction,
  registerTeamAction,
  type RegistrationState,
} from "@/actions/public-registration";
import { SubmitButton } from "@/components/ui/submit-button";

const initialState: RegistrationState = {};

const inputClass =
  "h-11 w-full rounded-[10px] border border-ink/12 bg-white px-3.5 text-sm font-medium text-ink outline-none transition placeholder:text-muted/60 focus:border-purple focus:ring-4 focus:ring-purple/10";

export function RegistrationForm({
  event,
  registrationOpen,
  confirmedEntries,
  spotsLeft,
}: {
  event: {
    id: string;
    name: string;
    slug: string;
    participantType: string;
    teamMinSize: number | null;
    teamMaxSize: number | null;
    maxCapacity: number | null;
    registrationClose: Date;
  };
  registrationOpen: boolean;
  confirmedEntries: number;
  spotsLeft: number | null;
}) {
  const action =
    event.participantType === "TEAM" ? registerTeamAction : registerIndividualAction;
  const [state, formAction] = useActionState(action, initialState);

  useEffect(() => {
    if (state.ok) {
      toast.success("Entry confirmed", { description: state.message });
    } else if (state.error) {
      toast.error("Registration blocked", { description: state.error });
    }
  }, [state]);

  if (!registrationOpen) {
    return (
      <div className="rounded-[18px] border border-ink/10 bg-white p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-ink/5 text-muted">
            <LockKeyhole className="size-4" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-ink">Registration is closed</p>
            <p className="mt-0.5 text-xs text-muted">
              The entry window for {event.name} ended on{" "}
              {event.registrationClose.toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
              .
            </p>
          </div>
        </div>
        <p className="mt-4 rounded-lg bg-paper px-4 py-3 text-xs leading-relaxed text-muted">
          Already registered? Check the{" "}
          <Link href={`/events/${event.slug}?tab=fixtures`} className="font-bold text-purple underline">
            fixtures
          </Link>{" "}
          and{" "}
          <Link href={`/events/${event.slug}?tab=results`} className="font-bold text-purple underline">
            results
          </Link>{" "}
          tabs for your match updates.
        </p>
      </div>
    );
  }

  if (state.ok) {
    return (
      <div className="rounded-[18px] border border-green/20 bg-white p-6">
        <div className="flex size-12 items-center justify-center rounded-full bg-green/10 text-green">
          <CheckCircle2 className="size-6" />
        </div>
        <h3 className="mt-4 text-xl font-extrabold text-ink">You&apos;re on the sheet.</h3>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">{state.message}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href={`/events/${event.slug}?tab=${event.participantType === "TEAM" ? "teams" : "participants"}`}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-xs font-extrabold text-white"
          >
            View the entry list <ArrowRight className="size-3.5" />
          </Link>
          <Link
            href={`/events/${event.slug}?tab=fixtures`}
            className="inline-flex h-10 items-center rounded-full border border-ink/12 px-5 text-xs font-extrabold text-ink"
          >
            Open fixtures
          </Link>
        </div>
      </div>
    );
  }

  const isTeam = event.participantType === "TEAM";

  return (
    <div className="overflow-hidden rounded-[18px] border border-ink/10 bg-white">
      <div className="grid lg:grid-cols-[0.88fr_1.12fr]">
        <div className="relative overflow-hidden bg-ink p-6 text-white sm:p-8">
          <div className="absolute inset-0 line-grid opacity-30" />
          <div className="absolute -right-16 -top-16 size-48 rounded-full bg-purple/30 blur-[70px]" />
          <div className="relative z-10 flex h-full flex-col justify-between gap-8">
            <div>
              <p className="eyebrow text-[0.55rem] text-white/35">
                <span className="h-px w-6 bg-purple-hi" /> Secure your entry
              </p>
              <h3 className="display mt-4 text-4xl sm:text-5xl">
                {isTeam ? "Bring the squad." : "Take the stage."}
              </h3>
              <p className="mt-4 text-sm leading-relaxed text-white/50">
                {isTeam
                  ? `Build a roster between ${event.teamMinSize ?? 1} and ${event.teamMaxSize ?? "unlimited"} players. Every member's schedule is checked for conflicts before fixtures lock.`
                  : "Register with your college student ID. Eligibility, capacity and duplicate entries are verified instantly."}
              </p>
            </div>

            <div className="space-y-3">
              {[
                { icon: ShieldCheck, text: "Verified student eligibility" },
                { icon: Users, text: "Real-time capacity protection" },
                { icon: ClipboardCheck, text: "Instant confirmation & audit trail" },
              ].map((item) => (
                <div key={item.text} className="flex items-center gap-2.5 text-xs font-semibold text-white/60">
                  <item.icon className="size-3.5 text-purple-hi" /> {item.text}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-4">
              <div>
                <p className="numeric text-2xl font-bold">{confirmedEntries}</p>
                <p className="mt-1 text-[0.52rem] font-extrabold uppercase tracking-[0.15em] text-white/30">
                  Entries confirmed
                </p>
              </div>
              <div>
                <p className="numeric text-2xl font-bold">
                  {spotsLeft === null ? "∞" : spotsLeft}
                </p>
                <p className="mt-1 text-[0.52rem] font-extrabold uppercase tracking-[0.15em] text-white/30">
                  Spots remaining
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <form action={formAction} className="space-y-4">
            <input type="hidden" name="eventId" value={event.id} />

            {isTeam ? (
              <>
                <Field
                  label="Team name"
                  name="teamName"
                  placeholder="e.g. Neon Vipers"
                  error={state.fieldErrors?.teamName}
                  required
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Captain student ID"
                    name="captainStudentId"
                    placeholder="2024CS012"
                    error={state.fieldErrors?.captainStudentId}
                    required
                  />
                  <Field
                    label="Captain college email"
                    name="captainEmail"
                    type="email"
                    placeholder="captain@astra.edu"
                    error={state.fieldErrors?.captainEmail}
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="memberIds"
                    className="flex items-center justify-between text-[0.68rem] font-extrabold uppercase tracking-[0.12em] text-ink/65"
                  >
                    Roster student IDs
                    <span className="text-[0.58rem] font-medium normal-case tracking-normal text-muted">
                      Captain is added automatically
                    </span>
                  </label>
                  <textarea
                    id="memberIds"
                    name="memberIds"
                    rows={4}
                    placeholder={"2024CS013\n2024IT014\n2024EC015"}
                    className="mt-2 min-h-24 w-full resize-y rounded-[10px] border border-ink/12 bg-white px-3.5 py-3 text-sm font-mono outline-none transition placeholder:text-muted/50 focus:border-purple focus:ring-4 focus:ring-purple/10"
                    required
                  />
                  <p className="mt-1.5 text-[0.62rem] leading-relaxed text-muted">
                    One student ID per line or comma-separated. All players must be
                    eligible, active, and not registered elsewhere in this event.
                  </p>
                  {state.fieldErrors?.memberIds && (
                    <p className="mt-1 text-xs font-semibold text-red">
                      {state.fieldErrors.memberIds}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <>
                <Field
                  label="Student ID"
                  name="studentId"
                  placeholder="2024CS012"
                  error={state.fieldErrors?.studentId}
                  required
                />
                <Field
                  label="College email"
                  name="email"
                  type="email"
                  placeholder="you@astra.edu"
                  error={state.fieldErrors?.email}
                  required
                />
                <p className="rounded-lg bg-paper px-3.5 py-3 text-[0.7rem] leading-relaxed text-muted">
                  We verify your student record before confirming the entry. Use
                  the same email registered in the college database.
                </p>
              </>
            )}

            {state.error && (
              <p role="alert" className="rounded-lg border border-red/20 bg-red/5 px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-red">
                {state.error}
              </p>
            )}

            <SubmitButton
              size="lg"
              pendingLabel={isTeam ? "Submitting roster…" : "Confirming entry…"}
              className="w-full"
            >
              {isTeam ? "Submit team entry" : "Confirm my entry"}
              <ArrowRight className="size-4" />
            </SubmitButton>
            <p className="text-center text-[0.6rem] leading-relaxed text-muted">
              By registering you confirm that all submitted student records are
              accurate and agree to the event rules and code of conduct.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  name,
  type = "text",
  placeholder,
  error,
  required,
}: {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  error?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-1.5 block text-[0.68rem] font-extrabold uppercase tracking-[0.12em] text-ink/65"
      >
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        placeholder={placeholder}
        required={required}
        className={inputClass}
      />
      {error && <p className="mt-1 text-xs font-semibold text-red">{error}</p>}
    </div>
  );
}
