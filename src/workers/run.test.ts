import { expect, test, vi } from "vitest";
import { preset } from "../templates";
import type { Command, Reply } from "./run";

test("worker rejects stale runs, retains paused state and resets seeded traffic", async () => {
  vi.useFakeTimers({ toFake: ["performance", "setInterval", "clearInterval"] });
  let reply: Reply | undefined;
  const scope = {
    onmessage: (_: MessageEvent<Command>) => void _,
    postMessage: (msg: Reply) => {
      reply = msg;
    },
  };
  vi.stubGlobal("self", scope);
  try {
    await import("./run");
    const g = preset();
    g.seed = 1140;
    g.reads = 37;
    const send = (id: number, paused = false) => {
      scope.onmessage({
        data: structuredClone({ g, id, paused }),
      } as MessageEvent<Command>);
      vi.advanceTimersByTime(100);
      return reply!;
    };
    const first = send(1);
    expect(first.s.generated).toBe(100);
    expect(send(2).s).toEqual(first.s);
    expect(send(1, true).id).toBe(2);
    const paused = send(2, true);
    expect(paused.s.generated).toBe(200);
    expect(send(2, true)).toEqual(paused);
    g.seed = 5;
    expect(send(2).s.time).toBe(100);
  } finally {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
