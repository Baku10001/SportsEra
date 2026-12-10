"use client";

import { useActionState, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ImageIcon,
  Info,
  Save,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import {
  createEventAction,
  updateEventAction,
  type EventActionState,
} from "@/actions/admin/events";
import { SubmitButton } from "@/components/ui/submit-button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { getSportMeta, SPORTS } from "@/lib/constants";
import { toDateInput, toDateTimeInput } from "@/lib/format";
import { cn } from "@/lib/utils";

const initialState: EventActionState = {};

const IMAGE_CHOICES = [
  "/images/events/football.jpg",
  "/images/events/basketball.jpg",
  "/images/events/volleyball.jpg",
  "/images/events/cricket.jpg",
  "/images/events/badminton.jpg",
  "/images/events/table-tennis.jpg",
  "/images/events/chess.jpg",
  "/images/events/valorant.jpg",
  "/images/events/pubg.jpg",
  "/images/events/eafc.jpg",
  "/images/events/championship.jpg",
];

export type EventFormEvent = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category: string;
  sport: string;
  format: string;
  participantType: string;
  teamMinSize: number | null;
  teamMaxSize: number | null;
  maxCapacity: number | null;
  imageUrl: string | null;
  venueId: string | null;
  registrationOpen: Date;
  registrationClose: Date;
  startDate: Date;
  endDate: Date;
  matchDuration: number;
  status: string;
  featured: boolean;
  rules: string | null;
  eligibility: string | null;
  tieBreakRules: string | null;
};

export function EventForm({
  mode,
  event,
  venues,
}: {
  mode: "create" | "update";
  event?: EventFormEvent;
  venues: Array<{ id: string; name: string }>;
}) {
  const [state, formAction] = useActionState(
    mode === "create" ? createEventAction : updateEventAction,
    initialState
  );
  const [sport, setSport] = useState(event?.sport ?? "Football");
  const [category, setCategory] = useState(event?.category ?? "SPORT");
  const [participantType, setParticipantType] = useState(
    event?.participantType ?? "TEAM"
  );
  const [image, setImage] = useState(
    event?.imageUrl ?? getSportMeta(event?.sport ?? "Football").image
  );
  const [defaults] = useState(() => {
    const now = new Date();
    return {
      registrationOpen: now,
      registrationClose: new Date(now.getTime() + 7 * 86_400_000),
      startDate: now,
      endDate: new Date(now.getTime() + 3 * 86_400_000),
    };
  });

  useEffect(() => {
    if (state.ok) {
      toast.success("Event saved", { description: state.message });
    } else if (state.error) {
      toast.error("Could not save event", { description: state.error });
    }
  }, [state]);

  const sportMeta = getSportMeta(sport);

  return (
    <form action={formAction} className="space-y-5">
      {event && <input type="hidden" name="eventId" value={event.id} />}

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <FormSection
            icon={Trophy}
            title="Event identity"
            description="The public name, sport and competition format."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Event name" htmlFor="name" error={state.fieldErrors?.name} className="sm:col-span-2">
                <Input
                  id="name"
                  name="name"
                  defaultValue={event?.name}
                  placeholder="e.g. Football Championship"
                  required
                  maxLength={80}
                />
              </Field>
              <Field
                label="URL slug"
                htmlFor="slug"
                hint="Optional — generated from the name"
                error={state.fieldErrors?.slug}
                className="sm:col-span-2"
              >
                <div className="flex items-center rounded-[10px] border border-ink/12 bg-white focus-within:border-purple focus-within:ring-4 focus-within:ring-purple/10">
                  <span className="border-r border-ink/8 px-3 text-[0.65rem] font-bold text-muted">
                    /events/
                  </span>
                  <input
                    id="slug"
                    name="slug"
                    defaultValue={event?.slug}
                    placeholder="football-championship"
                    className="h-11 w-full rounded-r-[10px] bg-transparent px-3 text-sm font-medium outline-none"
                  />
                </div>
              </Field>
              <Field label="Category" htmlFor="category" error={state.fieldErrors?.category}>
                <Select
                  id="category"
                  name="category"
                  value={category}
                  onChange={(changeEvent) => setCategory(changeEvent.target.value)}
                >
                  <option value="SPORT">Sport</option>
                  <option value="ESPORTS">Esports</option>
                </Select>
              </Field>
              <Field label="Sport" htmlFor="sport" error={state.fieldErrors?.sport}>
                <Select
                  id="sport"
                  name="sport"
                  value={sport}
                  onChange={(changeEvent) => {
                    const next = changeEvent.target.value;
                    setSport(next);
                    setImage(getSportMeta(next).image);
                    if (["Valorant", "PUBG Mobile", "EA SPORTS FC"].includes(next)) {
                      setCategory("ESPORTS");
                    }
                  }}
                >
                  {SPORTS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Format" htmlFor="format">
                <Select id="format" name="format" defaultValue={event?.format ?? "SINGLE_ELIMINATION"}>
                  <option value="SINGLE_ELIMINATION">Single elimination (knockout)</option>
                  <option value="ROUND_ROBIN">Round robin (league)</option>
                </Select>
              </Field>
              <Field label="Participant type" htmlFor="participantType">
                <Select
                  id="participantType"
                  name="participantType"
                  value={participantType}
                  onChange={(changeEvent) => setParticipantType(changeEvent.target.value)}
                >
                  <option value="TEAM">Team event</option>
                  <option value="INDIVIDUAL">Individual event</option>
                </Select>
              </Field>
              <Field
                label="Description"
                htmlFor="description"
                hint="Shown on the public event page"
                className="sm:col-span-2"
              >
                <Textarea
                  id="description"
                  name="description"
                  defaultValue={event?.description ?? ""}
                  rows={3}
                  placeholder="What makes this event worth entering?"
                />
              </Field>
            </div>
          </FormSection>

          <FormSection
            icon={CalendarDays}
            title="Dates & registration window"
            description="All times use the campus timezone. Registration opens and closes automatically."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Registration opens" htmlFor="registrationOpen">
                <Input
                  id="registrationOpen"
                  name="registrationOpen"
                  type="datetime-local"
                  required
                  defaultValue={toDateTimeInput(
                    event?.registrationOpen ?? defaults.registrationOpen
                  )}
                />
              </Field>
              <Field
                label="Registration closes"
                htmlFor="registrationClose"
                error={state.fieldErrors?.registrationClose}
              >
                <Input
                  id="registrationClose"
                  name="registrationClose"
                  type="datetime-local"
                  required
                  defaultValue={toDateTimeInput(
                    event?.registrationClose ?? defaults.registrationClose
                  )}
                />
              </Field>
              <Field label="Event starts" htmlFor="startDate" error={state.fieldErrors?.startDate}>
                <Input
                  id="startDate"
                  name="startDate"
                  type="date"
                  required
                  defaultValue={toDateInput(
                    event?.startDate ?? defaults.startDate
                  )}
                />
              </Field>
              <Field label="Event ends" htmlFor="endDate" error={state.fieldErrors?.endDate}>
                <Input
                  id="endDate"
                  name="endDate"
                  type="date"
                  required
                  defaultValue={toDateInput(
                    event?.endDate ?? defaults.endDate
                  )}
                />
              </Field>
              <Field label="Default match duration (minutes)" htmlFor="matchDuration">
                <Input
                  id="matchDuration"
                  name="matchDuration"
                  type="number"
                  min={5}
                  max={600}
                  defaultValue={event?.matchDuration ?? 60}
                />
              </Field>
              <Field label="Venue" htmlFor="venueId">
                <Select id="venueId" name="venueId" defaultValue={event?.venueId ?? ""}>
                  <option value="">Venue to be confirmed</option>
                  {venues.map((venue) => (
                    <option key={venue.id} value={venue.id}>
                      {venue.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </FormSection>

          <FormSection
            icon={Users}
            title="Capacity & roster rules"
            description={
              participantType === "TEAM"
                ? "Control squad size and the maximum number of teams."
                : "Control the maximum number of individual entrants."
            }
          >
            <div className="grid gap-4 sm:grid-cols-3">
              {participantType === "TEAM" ? (
                <>
                  <Field label="Minimum roster" htmlFor="teamMinSize">
                    <Input
                      id="teamMinSize"
                      name="teamMinSize"
                      type="number"
                      min={1}
                      max={40}
                      defaultValue={event?.teamMinSize ?? 5}
                    />
                  </Field>
                  <Field label="Maximum roster" htmlFor="teamMaxSize" error={state.fieldErrors?.teamMaxSize}>
                    <Input
                      id="teamMaxSize"
                      name="teamMaxSize"
                      type="number"
                      min={1}
                      max={40}
                      defaultValue={event?.teamMaxSize ?? 11}
                    />
                  </Field>
                </>
              ) : (
                <div className="sm:col-span-2">
                  <div className="flex items-start gap-2 rounded-lg border border-purple/15 bg-purple/[0.04] px-3.5 py-3 text-[0.68rem] leading-relaxed text-ink/60">
                    <Info className="mt-0.5 size-3.5 shrink-0 text-purple" />
                    Individual events use a single-player roster. Each registrant is
                    eligibility-checked against the official student record.
                  </div>
                </div>
              )}
              <Field label="Entry capacity" htmlFor="maxCapacity" hint="Blank = unlimited">
                <Input
                  id="maxCapacity"
                  name="maxCapacity"
                  type="number"
                  min={2}
                  max={512}
                  defaultValue={event?.maxCapacity ?? ""}
                />
              </Field>
            </div>
          </FormSection>

          <FormSection
            icon={ShieldCheck}
            title="Rules & eligibility"
            description="Published verbatim on the public event page."
          >
            <div className="space-y-4">
              <Field label="Rules & regulations" htmlFor="rules">
                <Textarea
                  id="rules"
                  name="rules"
                  defaultValue={event?.rules ?? ""}
                  rows={4}
                  placeholder="Match rules, equipment, conduct and disciplinary process."
                />
              </Field>
              <Field label="Eligibility criteria" htmlFor="eligibility">
                <Textarea
                  id="eligibility"
                  name="eligibility"
                  defaultValue={event?.eligibility ?? ""}
                  rows={3}
                  placeholder="Who can enter, minimum attendance, college ID requirements."
                />
              </Field>
              <Field label="Tie-break rules" htmlFor="tieBreakRules">
                <Textarea
                  id="tieBreakRules"
                  name="tieBreakRules"
                  defaultValue={event?.tieBreakRules ?? ""}
                  rows={3}
                  placeholder="How drawn matches and tied standings are decided."
                />
              </Field>
            </div>
          </FormSection>
        </div>

        <aside className="space-y-5">
          <FormSection
            icon={ImageIcon}
            title="Cover image"
            description="Choose a championship photograph or use a custom URL."
          >
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-ink/10 bg-paper">
              {image ? (
                <Image
                  src={image}
                  alt="Event cover preview"
                  fill
                  sizes="400px"
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-muted">
                  <ImageIcon className="size-6" />
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 to-transparent p-3">
                <p className="text-[0.55rem] font-extrabold uppercase tracking-[0.14em] text-white/50">
                  Live preview
                </p>
                <p className="mt-0.5 truncate text-xs font-extrabold text-white">
                  {sportMeta.label} · {category === "ESPORTS" ? "Esports" : "Sport"}
                </p>
              </div>
            </div>
            <div className="mt-3">
              <Field label="Image path or URL" htmlFor="imageUrl">
                <Input
                  id="imageUrl"
                  name="imageUrl"
                  value={image}
                  onChange={(changeEvent) => setImage(changeEvent.target.value)}
                  placeholder="/images/events/football.jpg"
                />
              </Field>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {IMAGE_CHOICES.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => setImage(choice)}
                  aria-label={`Use image ${choice.split("/").pop()}`}
                  className={cn(
                    "relative aspect-square overflow-hidden rounded-lg border-2 transition",
                    image === choice
                      ? "border-purple ring-2 ring-purple/20"
                      : "border-transparent opacity-70 hover:opacity-100"
                  )}
                >
                  <Image src={choice} alt="" fill sizes="80px" className="object-cover" />
                </button>
              ))}
            </div>
          </FormSection>

          <FormSection
            icon={Sparkles}
            title="Visibility"
            description="Only published or ongoing events appear on the public site."
          >
            <div className="space-y-4">
              <Field label="Event status" htmlFor="status">
                <Select id="status" name="status" defaultValue={event?.status ?? "DRAFT"}>
                  <option value="DRAFT">Draft — hidden</option>
                  <option value="PUBLISHED">Published — registration open</option>
                  <option value="ONGOING">Ongoing — live competition</option>
                  <option value="COMPLETED">Completed — results final</option>
                  <option value="CANCELLED">Cancelled</option>
                  <option value="ARCHIVED">Archived</option>
                </Select>
              </Field>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-ink/10 bg-paper px-3.5 py-3">
                <input
                  type="checkbox"
                  name="featured"
                  defaultChecked={event?.featured}
                  className="mt-0.5 size-4 rounded border-ink/20 accent-purple"
                />
                <span>
                  <span className="block text-xs font-extrabold text-ink">
                    Feature on the homepage
                  </span>
                  <span className="mt-0.5 block text-[0.62rem] leading-relaxed text-muted">
                    Featured events lead the public event grid and hero spotlight.
                  </span>
                </span>
              </label>

              {state.error && (
                <p
                  role="alert"
                  className="rounded-lg border border-red/20 bg-red/5 px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-red"
                >
                  {state.error}
                </p>
              )}

              <SubmitButton className="w-full" size="md">
                {mode === "create" ? (
                  <>
                    Create event <ArrowRight className="size-4" />
                  </>
                ) : (
                  <>
                    <Save className="size-4" /> Save changes
                  </>
                )}
              </SubmitButton>
              <p className="text-center text-[0.6rem] leading-relaxed text-muted">
                Changes are audit-logged and broadcast to live schedules.
              </p>
            </div>
          </FormSection>

          {event && (
            <div className="rounded-[14px] border border-ink/8 bg-white p-4">
              <p className="text-[0.55rem] font-extrabold uppercase tracking-[0.14em] text-muted">
                Quick links
              </p>
              <div className="mt-2 space-y-1">
                <Link
                  href={`/events/${event.slug}`}
                  className="flex items-center justify-between rounded-lg px-2 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-paper hover:text-ink"
                >
                  Public event page <ArrowRight className="size-3" />
                </Link>
                <Link
                  href={`/admin/schedule?event=${event.id}`}
                  className="flex items-center justify-between rounded-lg px-2 py-1.5 text-xs font-bold text-ink/70 transition hover:bg-paper hover:text-ink"
                >
                  Schedule desk <ArrowRight className="size-3" />
                </Link>
              </div>
            </div>
          )}
        </aside>
      </div>
    </form>
  );
}

function FormSection({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof Trophy;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[14px] border border-ink/8 bg-white">
      <div className="flex items-start gap-3 border-b border-ink/7 px-5 py-4">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-purple/8 text-purple">
          <Icon className="size-4" />
        </span>
        <div>
          <h2 className="text-sm font-extrabold text-ink">{title}</h2>
          <p className="mt-0.5 text-[0.62rem] leading-relaxed text-muted">{description}</p>
        </div>
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}
