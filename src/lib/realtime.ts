import "server-only";

import { EventEmitter } from "node:events";

export type RealtimeTopic =
  | "matches"
  | "schedule"
  | "results"
  | "events"
  | "registrations";

type Bus = EventEmitter & { setMaxListeners: (n: number) => Bus };

const globalForBus = globalThis as unknown as { astraRealtimeBus?: Bus };

const bus: Bus =
  globalForBus.astraRealtimeBus ??
  (() => {
    const emitter = new EventEmitter() as Bus;
    emitter.setMaxListeners(100);
    return emitter;
  })();

if (process.env.NODE_ENV !== "production") globalForBus.astraRealtimeBus = bus;

export function broadcast(topics: RealtimeTopic[] = ["matches"]) {
  bus.emit("update", { topics, at: Date.now() });
}

export function subscribe(listener: (payload: { topics: RealtimeTopic[]; at: number }) => void) {
  bus.on("update", listener);
  return () => bus.off("update", listener);
}
