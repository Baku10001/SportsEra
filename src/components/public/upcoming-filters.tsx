"use client";

import { useRouter } from "next/navigation";
import { SlidersHorizontal, X } from "lucide-react";

export function UpcomingFilters({
  sports,
  venues,
  selectedSport,
  selectedVenue,
}: {
  sports: string[];
  venues: string[];
  selectedSport?: string;
  selectedVenue?: string;
}) {
  const router = useRouter();
  const active = Boolean(selectedSport || selectedVenue);

  const update = (key: "sport" | "venue", value: string) => {
    const params = new URLSearchParams();
    const nextSport = key === "sport" ? value : selectedSport ?? "";
    const nextVenue = key === "venue" ? value : selectedVenue ?? "";
    if (nextSport) params.set("sport", nextSport);
    if (nextVenue) params.set("venue", nextVenue);
    params.set("view", "list");
    router.push(`/schedule?${params.toString()}#schedule`, { scroll: false });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 inline-flex items-center gap-1.5 text-[0.58rem] font-extrabold uppercase tracking-[0.14em] text-muted">
        <SlidersHorizontal className="size-3" /> Filter
      </span>
      <label htmlFor="home-sport-filter" className="sr-only">
        Filter upcoming matches by sport
      </label>
      <select
        id="home-sport-filter"
        value={selectedSport ?? ""}
        onChange={(event) => update("sport", event.target.value)}
        className="h-8 rounded-full border border-ink/12 bg-white px-3 text-[0.65rem] font-bold text-ink/70 outline-none focus:border-purple"
      >
        <option value="">All sports</option>
        {sports.map((sport) => (
          <option key={sport} value={sport}>
            {sport}
          </option>
        ))}
      </select>
      <label htmlFor="home-venue-filter" className="sr-only">
        Filter upcoming matches by venue
      </label>
      <select
        id="home-venue-filter"
        value={selectedVenue ?? ""}
        onChange={(event) => update("venue", event.target.value)}
        className="h-8 rounded-full border border-ink/12 bg-white px-3 text-[0.65rem] font-bold text-ink/70 outline-none focus:border-purple"
      >
        <option value="">All venues</option>
        {venues.map((venue) => (
          <option key={venue} value={venue}>
            {venue}
          </option>
        ))}
      </select>
      {active && (
        <button
          type="button"
          onClick={() => router.push("/schedule?view=list#schedule")}
          className="inline-flex h-8 items-center gap-1 rounded-full border border-ink/10 px-2.5 text-[0.62rem] font-bold text-muted hover:border-ink/30 hover:text-ink"
        >
          <X className="size-3" /> Clear
        </button>
      )}
    </div>
  );
}
