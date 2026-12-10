"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Listens for tournament updates on the server-sent event stream and refreshes
 * the current server component tree. A slow polling fallback covers proxies
 * that do not support SSE and browser reconnects.
 */
export function LiveSync() {
  const router = useRouter();
  const pathname = usePathname();
  const [lastPulse, setLastPulse] = useState<number | null>(null);

  useEffect(() => {
    let source: EventSource | null = null;
    let reconnect: ReturnType<typeof setTimeout> | null = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      source = new EventSource("/api/realtime");

      source.addEventListener("update", () => {
        setLastPulse(Date.now());
        router.refresh();
      });

      source.onerror = () => {
        source?.close();
        if (!closed) reconnect = setTimeout(connect, 5000);
      };
    };

    connect();

    const poll = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 60000);

    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      closed = true;
      source?.close();
      if (reconnect) clearTimeout(reconnect);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, pathname]);

  return (
    <span
      aria-hidden
      data-live-sync
      data-last-pulse={lastPulse ?? ""}
      className="pointer-events-none fixed bottom-4 right-4 z-[80] hidden"
    />
  );
}
