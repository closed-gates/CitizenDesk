import test from "node:test";
import assert from "node:assert/strict";
import { mayRequeue, queueForecast, type QueueEntry } from "./queue-rules.ts";

test("missed calls allow a full minute and parallel desks reduce the estimated wait", () => {
  const now = new Date("2026-12-12T05:00:00Z");
  assert.equal(mayRequeue(now, new Date(+now + 59999)), false);
  assert.equal(mayRequeue(now, new Date(+now + 60000)), true);
  const rows: QueueEntry[] = [1,2,3,4].map(id => ({
    id, stage: id < 3 ? "CALLED" : "WAITING", minutes: id === 1 ? 5 : null,
    desk: id < 3 ? id : null, events: [{ stage: "CALLED", at: now }],
  }));
  const { waits } = queueForecast(rows, 12, now);
  assert.deepEqual(waits.get(3), { ahead: 0, low: 5, high: 10 });
  assert.deepEqual(waits.get(4), { ahead: 1, low: 10, high: 15 });
  assert.equal(queueForecast(rows.slice(2), null, now).waits.get(4)?.low, null);
});

