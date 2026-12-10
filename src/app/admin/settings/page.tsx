import Link from "next/link";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  KeyRound,
  LockKeyhole,
  MapPin,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  UserRound,
  Users,
} from "lucide-react";

import {
  changeProfilePasswordAction,
  createVenueAction,
  deleteVenueAction,
  updateProfileAction,
  updateVenueAction,
} from "@/actions/admin/settings";
import { ConfirmSubmit } from "@/components/admin/confirm-button";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelHeader } from "@/components/ui/surface";
import { SubmitButton } from "@/components/ui/submit-button";
import { ROLE_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { hasPermission, requireUser } from "@/lib/permissions";
import { initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    saved?: string;
    venue?: string;
  }>;
}) {
  const user = await requireUser("/admin/settings");
  const params = await searchParams;
  const canManageVenues = hasPermission(user, "settings.manage");

  const [account, venues] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: {
        name: true,
        email: true,
        role: true,
        createdAt: true,
        passwordHash: true,
      },
    }),
    prisma.venue.findMany({
      include: { _count: { select: { matches: true, events: true } } },
      orderBy: { name: "asc" },
    }),
  ]);

  const savedMessage =
    params.saved === "profile"
      ? "Profile updated. Your name and email are used across the control room."
      : params.saved === "password"
        ? "Password changed. Use the new password next time you sign in."
        : params.saved === "venue"
          ? "Venue saved. It is now available in the scheduling desk."
          : params.saved === "venue-deleted"
            ? "Venue deleted."
            : null;

  return (
    <>
      <AdminPageHeader
        eyebrow="Account & platform"
        title="Settings"
        description="Manage your profile, rotate your password and maintain the venues used by the scheduling engine."
        actions={
          <Link
            href="/admin"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-ink/12 px-4 text-xs font-extrabold text-ink"
          >
            <CalendarDays className="size-3.5" /> Control room
          </Link>
        }
      />

      {params.error && (
        <div className="mb-4 rounded-xl border border-red/20 bg-red/5 px-4 py-3 text-xs font-semibold text-red">
          {params.error}
        </div>
      )}
      {savedMessage && (
        <div className="mb-4 rounded-xl border border-green/20 bg-green/5 px-4 py-3 text-xs font-semibold text-green">
          {savedMessage}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title={
                <span className="inline-flex items-center gap-2">
                  <UserRound className="size-4 text-purple" /> Your profile
                </span>
              }
              description="Displayed on audit entries and scorekeeper assignments."
            />
            <form action={updateProfileAction} className="space-y-4 p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-12 items-center justify-center rounded-full bg-purple/10 text-sm font-extrabold text-purple">
                  {initials(account?.name ?? user.name)}
                </span>
                <div>
                  <p className="text-sm font-extrabold text-ink">
                    {account?.name ?? user.name}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Badge tone="purple">
                      {ROLE_LABELS[user.role] ?? user.role}
                    </Badge>
                    {account && (
                      <span className="text-[0.55rem] text-muted">
                        Joined {formatDate(account.createdAt)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                  Full name
                  <input
                    name="name"
                    defaultValue={user.name}
                    required
                    minLength={2}
                    maxLength={80}
                    className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-3 text-xs font-semibold normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                  />
                </label>
                <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                  Email
                  <input
                    name="email"
                    type="email"
                    defaultValue={user.email}
                    required
                    className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-3 text-xs font-semibold normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                  />
                </label>
              </div>

              <SubmitButton size="sm" pendingLabel="Saving…">
                <Save className="size-3.5" /> Save profile
              </SubmitButton>
            </form>
          </Panel>

          <Panel>
            <PanelHeader
              title={
                <span className="inline-flex items-center gap-2">
                  <KeyRound className="size-4 text-orange" /> Password
                </span>
              }
              description="Rotate your own password. Staff resets are handled by a Super Admin."
            />
            <form action={changeProfilePasswordAction} className="space-y-3 p-5">
              <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                Current password
                <input
                  name="currentPassword"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-3 text-xs font-semibold normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                  New password
                  <input
                    name="newPassword"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-3 text-xs font-semibold normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                  />
                </label>
                <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                  Confirm password
                  <input
                    name="confirmPassword"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="mt-1.5 h-10 w-full rounded-lg border border-ink/12 bg-white px-3 text-xs font-semibold normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
                  />
                </label>
              </div>
              <SubmitButton size="sm" variant="outline" pendingLabel="Updating…">
                <LockKeyhole className="size-3.5" /> Update password
              </SubmitButton>
            </form>
          </Panel>

          <Panel>
            <PanelHeader
              title={
                <span className="inline-flex items-center gap-2">
                  <Building2 className="size-4 text-green" /> Venues
                </span>
              }
              description={`${venues.length} venues available to fixtures and events.`}
            />
            <div className="divide-y divide-ink/6">
              {venues.map((venue) => (
                <div key={venue.id} className="px-4 py-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex size-8 items-center justify-center rounded-lg bg-ink/5 text-muted">
                        <MapPin className="size-4" />
                      </span>
                      <div>
                        <p className="text-xs font-extrabold text-ink">
                          {venue.name}
                        </p>
                        <p className="text-[0.56rem] text-muted">
                          {venue.location ?? "Location not set"}
                          {venue.capacity ? ` · capacity ${venue.capacity}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge tone="muted">{venue._count.events} events</Badge>
                      <Badge tone="muted">{venue._count.matches} matches</Badge>
                    </div>
                  </div>

                  {canManageVenues && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-10">
                      <details>
                        <summary className="inline-flex h-7 cursor-pointer list-none items-center gap-1 rounded-full border border-ink/10 px-2.5 text-[0.55rem] font-extrabold text-muted transition hover:border-purple hover:text-purple">
                          Edit venue
                        </summary>
                        <form
                          action={updateVenueAction}
                          className="mt-2 grid gap-2 rounded-lg border border-ink/8 bg-paper p-3 sm:grid-cols-[1fr_1.2fr_0.6fr_auto]"
                        >
                          <input type="hidden" name="venueId" value={venue.id} />
                          <input
                            name="name"
                            defaultValue={venue.name}
                            required
                            aria-label="Venue name"
                            className="h-8 rounded-md border border-ink/12 bg-white px-2 text-[0.62rem] font-semibold text-ink outline-none focus:border-purple"
                          />
                          <input
                            name="location"
                            defaultValue={venue.location ?? ""}
                            aria-label="Location"
                            placeholder="Location"
                            className="h-8 rounded-md border border-ink/12 bg-white px-2 text-[0.62rem] font-semibold text-ink outline-none focus:border-purple"
                          />
                          <input
                            name="capacity"
                            type="number"
                            min={1}
                            max={200000}
                            defaultValue={venue.capacity ?? ""}
                            aria-label="Capacity"
                            placeholder="Capacity"
                            className="h-8 rounded-md border border-ink/12 bg-white px-2 text-[0.62rem] font-semibold text-ink outline-none focus:border-purple"
                          />
                          <SubmitButton
                            size="sm"
                            className="h-8 px-3 text-[0.55rem]"
                            pendingLabel="Saving…"
                          >
                            Save
                          </SubmitButton>
                        </form>
                      </details>

                      {venue._count.matches === 0 && venue._count.events === 0 && (
                        <form action={deleteVenueAction}>
                          <input type="hidden" name="venueId" value={venue.id} />
                          <ConfirmSubmit
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2.5 text-[0.55rem] text-red"
                            pendingLabel="Deleting…"
                            message={`Delete ${venue.name}? This cannot be undone.`}
                          >
                            <Trash2 className="size-2.5" /> Delete
                          </ConfirmSubmit>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {venues.length === 0 && (
                <p className="px-4 py-8 text-center text-[0.62rem] text-muted">
                  No venues yet. Add the first one below.
                </p>
              )}
            </div>

            {canManageVenues && (
              <form
                action={createVenueAction}
                className="grid gap-2 border-t border-ink/8 bg-paper/60 p-4 sm:grid-cols-[1fr_1.2fr_0.6fr_auto]"
              >
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="Venue name"
                  aria-label="New venue name"
                  className="h-9 rounded-lg border border-ink/12 bg-white px-2.5 text-[0.65rem] font-semibold text-ink outline-none focus:border-purple"
                />
                <input
                  name="location"
                  placeholder="Location (optional)"
                  aria-label="New venue location"
                  className="h-9 rounded-lg border border-ink/12 bg-white px-2.5 text-[0.65rem] font-semibold text-ink outline-none focus:border-purple"
                />
                <input
                  name="capacity"
                  type="number"
                  min={1}
                  max={200000}
                  placeholder="Capacity"
                  aria-label="New venue capacity"
                  className="h-9 rounded-lg border border-ink/12 bg-white px-2.5 text-[0.65rem] font-semibold text-ink outline-none focus:border-purple"
                />
                <SubmitButton
                  size="sm"
                  className="h-9 px-3.5 text-[0.58rem]"
                  pendingLabel="Adding…"
                >
                  <Plus className="size-3" /> Add
                </SubmitButton>
              </form>
            )}
            {!canManageVenues && (
              <p className="border-t border-ink/8 bg-paper/60 px-4 py-3 text-[0.58rem] leading-relaxed text-muted">
                Only a Super Admin can add or edit venues. Ask the tournament
                office to add a new ground or court.
              </p>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Session" description="Your current access context." />
            <div className="space-y-2.5 p-4">
              {[
                { label: "Signed in as", value: account?.name ?? user.name },
                { label: "Email", value: account?.email ?? user.email },
                { label: "Role", value: ROLE_LABELS[user.role] ?? user.role },
                {
                  label: "Session length",
                  value: "8 hours, then re-authenticate",
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-3 rounded-lg bg-paper px-3 py-2 text-[0.62rem]"
                >
                  <span className="font-semibold text-ink/60">{row.label}</span>
                  <span className="truncate font-extrabold text-ink">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Security policy"
              description="Applied on every request and mutation."
            />
            <div className="space-y-3 p-4">
              {[
                {
                  icon: ShieldCheck,
                  title: "Server-enforced roles",
                  body: "Permissions are checked in every server action and page load, not only in the UI.",
                },
                {
                  icon: Users,
                  title: "Event-scoped coordinators",
                  body: "Coordinators only reach events explicitly assigned to them.",
                },
                {
                  icon: CheckCircle2,
                  title: "Audited changes",
                  body: "Profile, venue, staff and scoring changes write an audit entry with before/after values.",
                },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-green/10 text-green">
                    <item.icon className="size-3.5" />
                  </span>
                  <div>
                    <p className="text-[0.64rem] font-extrabold text-ink">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[0.58rem] leading-relaxed text-muted">
                      {item.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <div className="rounded-[14px] border border-ink/8 bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-8 items-center justify-center rounded-lg bg-purple/10 text-purple">
                <LockKeyhole className="size-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-ink">Account safety</p>
                <p className="mt-1 text-[0.62rem] leading-relaxed text-muted">
                  Never share your password. Scorekeepers should sign in only on
                  assigned devices during a match. Report a lost device to a Super
                  Admin so the account can be deactivated immediately.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
