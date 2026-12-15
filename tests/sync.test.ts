import { test, vi, expect } from "vitest";
import { initial } from "../src/domain";
import { set, get } from "../src/store";
import { run } from "../src/sync";
const mock = vi.hoisted(() => vi.fn());
vi.mock("@tauri-apps/api/core", () => ({ invoke: mock, isTauri: () => true }));
vi.stubGlobal("window", { setTimeout: () => 0 });
test("importação repetida, alteração remota, conflito, confirmação de exclusão e reenvio", async () => {
  const sync = {
    account: "primary",
    selected: ["primary"],
    auto: true,
    target: "primary",
  };
  set({ d: { ...initial, sync }, week: "2026-12-14" });
  const ev = {
    id: "a",
    summary: "Teste",
    etag: "1",
    start: { dateTime: "2026-12-14T08:00" },
    end: { dateTime: "2026-12-14T09:00" },
  };
  let deleted = false;
  const updates: unknown[] = [];
  mock.mockImplementation(async (cmd, { q }) => {
    if (cmd === "save") return;
    if (q.op === "calendars")
      return {
        status: 200,
        body: {
          items: [{ id: "primary", primary: true, accessRole: "owner" }],
        },
      };
    if (q.op === "get" && q.event) return { status: 410 };
    if (q.op === "get")
      return { status: 200, body: { items: deleted ? [] : [ev, ev] } };
    if (q.op === "update") {
      updates.push(q);
      return { status: 200, body: { ...ev, etag: "4" } };
    }
    throw Error(q.op);
  });
  await run(false);
  await run(false);
  expect(get().d.activities).toHaveLength(1);
  ev.summary = "Remoto";
  ev.etag = "2";
  await run(false);
  expect(get().d.activities[0].title).toBe("Remoto");
  set({
    d: {
      ...get().d,
      activities: [{ ...get().d.activities[0], title: "Local" }],
    },
  });
  ev.etag = "3";
  await run(false);
  expect(updates).toHaveLength(0);
  expect(get().d.activities[0].title).toBe("Local");
  vi.stubGlobal(
    "confirm",
    vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true)
      .mockReturnValue(false),
  );
  await run();
  expect(updates).toMatchObject([{ etag: "3", body: { summary: "Local" } }]);
  deleted = true;
  await run(false);
  expect(get().d.links).toHaveLength(1);
  await run();
  expect(get().d.links).toHaveLength(0);
  expect(get().d.activities).toHaveLength(1);
});
