"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  RotateCcw,
  UploadCloud,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import {
  commitStudentImportAction,
  commitTeamImportAction,
  previewStudentImportAction,
  previewTeamImportAction,
  type ImportPreviewRow,
  type ImportState,
} from "@/actions/admin/imports";
import { cn } from "@/lib/utils";

const initialState: ImportState = {};

export function ImportWizard({
  teamEvents,
}: {
  teamEvents: Array<{ id: string; name: string }>;
}) {
  const [mode, setMode] = useState<"students" | "teams">("students");

  return (
    <div className="overflow-hidden rounded-[18px] border border-ink/8 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/8 bg-paper px-4 py-3">
        <div className="flex gap-1.5 rounded-full bg-white p-1">
          <button
            type="button"
            onClick={() => setMode("students")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.65rem] font-extrabold uppercase tracking-[0.08em] transition",
              mode === "students"
                ? "bg-ink text-white"
                : "text-muted hover:text-ink"
            )}
          >
            <Users className="size-3.5" /> Students
          </button>
          <button
            type="button"
            onClick={() => setMode("teams")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.65rem] font-extrabold uppercase tracking-[0.08em] transition",
              mode === "teams"
                ? "bg-ink text-white"
                : "text-muted hover:text-ink"
            )}
          >
            <FileSpreadsheet className="size-3.5" /> Teams
          </button>
        </div>
        <a
          href={`/admin/imports/templates/${mode}`}
          className="inline-flex items-center gap-1.5 text-[0.62rem] font-extrabold text-purple hover:underline"
        >
          <Download className="size-3.5" /> Download {mode} template
        </a>
      </div>

      {mode === "students" ? (
        <WizardPanel
          key="students"
          template="students"
          uploadAction={previewStudentImportAction}
          commitAction={commitStudentImportAction}
          acceptNote="Roll numbers already in the registry, or matching emails, are skipped automatically."
        />
      ) : (
        <WizardPanel
          key="teams"
          template="teams"
          uploadAction={previewTeamImportAction}
          commitAction={commitTeamImportAction}
          eventOptions={teamEvents}
          acceptNote="Rosters are checked against team size limits, student eligibility and existing memberships in the event."
        />
      )}
    </div>
  );
}

function WizardPanel({
  template,
  uploadAction,
  commitAction,
  eventOptions,
  acceptNote,
}: {
  template: "students" | "teams";
  uploadAction: (
    state: ImportState,
    formData: FormData
  ) => Promise<ImportState>;
  commitAction: (
    state: ImportState,
    formData: FormData
  ) => Promise<ImportState>;
  eventOptions?: Array<{ id: string; name: string }>;
  acceptNote: string;
}) {
  const router = useRouter();
  const [preview, previewAction, previewPending] = useActionState(
    uploadAction,
    initialState
  );
  const [commitState, commitFormAction, commitPending] = useActionState(commitAction, initialState);
  const [eventId, setEventId] = useState(eventOptions?.[0]?.id ?? "");
  const [file, setFile] = useState<File | null>(null);

  const readyRows = useMemo(
    () => (preview.rows ?? []).filter((row) => row.status === "ready"),
    [preview.rows]
  );
  const payload = useMemo(
    () =>
      JSON.stringify(
        template === "students"
          ? readyRows.map((row) => row.student).filter(Boolean)
          : readyRows.map((row) => row.team).filter(Boolean)
      ),
    [readyRows, template]
  );

  useEffect(() => {
    if (preview.error) {
      toast.error("Could not read that file", { description: preview.error });
    }
  }, [preview.error]);

  useEffect(() => {
    if (commitState.error) {
      toast.error("Import failed", { description: commitState.error });
    } else if (commitState.stage === "done") {
      toast.success("Import complete", {
        description: `${commitState.created ?? 0} created, ${
          commitState.skipped ?? 0
        } skipped.`,
      });
      router.refresh();
    }
  }, [commitState, router]);

  if (commitState.stage === "done") {
    return (
      <div className="space-y-4 p-5">
        <div className="rounded-[14px] border border-green/20 bg-green/5 p-5 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-green/10 text-green">
            <CheckCircle2 className="size-6" />
          </span>
          <p className="mt-3 text-sm font-extrabold text-ink">Import complete</p>
          <p className="mt-1 text-[0.68rem] text-muted">
            {commitState.created ?? 0} {template} created
            {commitState.skipped ? ` · ${commitState.skipped} skipped as duplicates` : ""}.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <a
              href={
                template === "students" ? "/admin/students" : "/admin/teams"
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[0.62rem] font-extrabold text-white hover:bg-charcoal"
            >
              View {template} <ArrowRight className="size-3" />
            </a>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-ink/12 px-4 text-[0.62rem] font-extrabold text-ink"
            >
              <RotateCcw className="size-3" /> Import another file
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-5">
      {!preview.stage && (
        <form action={previewAction} className="space-y-4">
          {eventOptions && (
            <label className="block text-[0.58rem] font-extrabold uppercase tracking-[0.12em] text-muted">
              Team event
              <select
                name="eventId"
                value={eventId}
                onChange={(event) => setEventId(event.target.value)}
                required
                className="mt-1.5 h-11 w-full rounded-lg border border-ink/12 bg-white px-3 text-xs font-semibold normal-case tracking-normal text-ink outline-none focus:border-purple focus:ring-4 focus:ring-purple/10"
              >
                {eventOptions.length === 0 && (
                  <option value="">Create a team event first</option>
                )}
                {eventOptions.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block cursor-pointer rounded-[14px] border-2 border-dashed border-ink/15 bg-paper/60 px-5 py-10 text-center transition hover:border-purple/50 hover:bg-purple/[0.02]">
            <input
              type="file"
              name="file"
              accept=".csv,.xlsx,.xlsm,text/csv"
              className="sr-only"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              required
            />
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-white text-purple shadow-sm">
              <UploadCloud className="size-5" />
            </span>
            <span className="mt-3 block text-xs font-extrabold text-ink">
              {file ? file.name : "Choose a CSV or XLSX file"}
            </span>
            <span className="mt-1 block text-[0.62rem] text-muted">
              Up to 1,000 rows · 8 MB maximum · first sheet is imported
            </span>
            {file && (
              <span className="mt-2 inline-block rounded-full bg-purple/10 px-2.5 py-1 font-mono text-[0.55rem] font-bold text-purple">
                {(file.size / 1024).toFixed(1)} KB
              </span>
            )}
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="max-w-md text-[0.6rem] leading-relaxed text-muted">
              {acceptNote}
            </p>
            <button
              type="submit"
              disabled={previewPending || (eventOptions ? !eventId : false)}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-xs font-extrabold text-white transition hover:bg-charcoal disabled:opacity-60"
            >
              {previewPending ? (
                <>
                  <LoaderCircle className="size-3.5 animate-spin" /> Reading file…
                </>
              ) : (
                <>
                  <ArrowRight className="size-3.5" /> Preview import
                </>
              )}
            </button>
          </div>

          {preview.error && (
            <p className="rounded-lg border border-red/20 bg-red/5 px-3.5 py-2.5 text-xs font-semibold text-red">
              {preview.error}
            </p>
          )}
        </form>
      )}

      {preview.stage === "preview" && preview.summary && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-extrabold text-ink">
                Preview · {preview.fileName}
              </p>
              <p className="text-[0.62rem] text-muted">
                Nothing is saved until you confirm the import.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-ink/12 px-3 text-[0.58rem] font-extrabold text-muted hover:text-ink"
            >
              <RotateCcw className="size-3" /> Choose a different file
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "Rows", value: preview.summary.total, tone: "ink" },
              { label: "Ready", value: preview.summary.ready, tone: "green" },
              {
                label: "Duplicates",
                value: preview.summary.duplicate,
                tone: "orange",
              },
              { label: "Invalid", value: preview.summary.invalid, tone: "red" },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-lg border border-ink/8 bg-paper/50 px-3 py-2.5"
              >
                <p className="text-[0.52rem] font-extrabold uppercase tracking-[0.12em] text-muted">
                  {stat.label}
                </p>
                <p
                  className={cn(
                    "numeric mt-0.5 text-lg font-bold",
                    stat.tone === "green"
                      ? "text-green"
                      : stat.tone === "orange"
                        ? "text-orange"
                        : stat.tone === "red"
                          ? "text-red"
                          : "text-ink"
                  )}
                >
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="max-h-[420px] overflow-auto rounded-lg border border-ink/8">
            <table className="w-full min-w-[560px] border-collapse text-left">
              <thead className="sticky top-0 bg-paper">
                <tr>
                  <th className="px-3 py-2 text-[0.52rem] font-extrabold uppercase tracking-[0.1em] text-muted">
                    Row
                  </th>
                  <th className="px-3 py-2 text-[0.52rem] font-extrabold uppercase tracking-[0.1em] text-muted">
                    {template === "students" ? "Student" : "Team"}
                  </th>
                  <th className="px-3 py-2 text-[0.52rem] font-extrabold uppercase tracking-[0.1em] text-muted">
                    Details
                  </th>
                  <th className="px-3 py-2 text-[0.52rem] font-extrabold uppercase tracking-[0.1em] text-muted">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {preview.rows?.map((row) => (
                  <PreviewRow key={row.row} row={row} template={template} />
                ))}
              </tbody>
            </table>
          </div>

          <form action={commitFormAction}>
            <input type="hidden" name="payload" value={payload} />
            {template === "teams" && (
              <input type="hidden" name="eventId" value={eventId} />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[0.6rem] text-muted">
                {readyRows.length} valid {template === "teams" ? "squads" : "students"}{" "}
                selected. Duplicate and invalid rows stay untouched.
              </p>
              <button
                type="submit"
                disabled={commitPending || readyRows.length === 0}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-green px-5 text-xs font-extrabold text-white transition hover:bg-[#117d4d] disabled:opacity-50"
              >
                {commitPending ? (
                  <>
                    <LoaderCircle className="size-3.5 animate-spin" /> Importing…
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-3.5" /> Import {readyRows.length}{" "}
                    rows
                  </>
                )}
              </button>
            </div>
          </form>

          {commitState.error && (
            <p className="rounded-lg border border-red/20 bg-red/5 px-3.5 py-2.5 text-xs font-semibold text-red">
              {commitState.error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function PreviewRow({
  row,
  template,
}: {
  row: ImportPreviewRow;
  template: "students" | "teams";
}) {
  const name =
    template === "students"
      ? row.display.fullName
      : row.display.teamName;
  const detail =
    template === "students"
      ? `${row.display.studentId} · ${row.display.email}`
      : `${row.display.roster} players · captain ${row.display.captain}`;

  return (
    <tr className="border-t border-ink/6">
      <td className="px-3 py-2 font-mono text-[0.58rem] text-muted">{row.row}</td>
      <td className="px-3 py-2 text-[0.65rem] font-bold text-ink">
        {name || "—"}
        <p className="font-normal text-muted">{detail}</p>
      </td>
      <td className="px-3 py-2 text-[0.58rem] text-muted">
        {template === "students"
          ? `${row.display.department} · ${row.display.eligibility.toLowerCase()}`
          : row.display.status.toLowerCase()}
      </td>
      <td className="px-3 py-2">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.52rem] font-extrabold uppercase tracking-[0.08em]",
            row.status === "ready"
              ? "bg-green/10 text-green"
              : row.status === "duplicate"
                ? "bg-orange/10 text-[#9a4a10]"
                : "bg-red/10 text-red"
          )}
        >
          {row.status === "ready" ? (
            <CheckCircle2 className="size-2.5" />
          ) : row.status === "duplicate" ? (
            <AlertTriangle className="size-2.5" />
          ) : (
            <XCircle className="size-2.5" />
          )}
          {row.status}
        </span>
        {row.message && (
          <p className="mt-0.5 max-w-[220px] text-[0.55rem] leading-snug text-muted">
            {row.message}
          </p>
        )}
      </td>
    </tr>
  );
}
