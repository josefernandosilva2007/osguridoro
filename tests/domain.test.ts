import { it, expect, vi } from "vitest";
import {
  initial,
  begin,
  toggle,
  elapsed,
  finish,
  schema,
  stats,
  streak,
  monday,
  removeCategory,
  move,
  columns,
  Activity,
  removeActivity,
  date,
} from "../src/domain";
import { decision, eventId, fromEvent } from "../src/sync";
const a: Activity = {
  id: "3d46f175-fe97-4ac6-8030-2b53ecc47aa1",
  day: "2026-12-14",
  title: "A",
  category: "c",
  start: 480,
  end: 540,
  description: "",
  status: "Pendente",
};
const data = {
  ...initial,
  activities: [a],
  categories: [{ id: "c", name: "Teste", color: "#334455" }],
};
const t = begin(data, a.id, "Regressivo", 25, 1000);
const s = finish(t, 61000);
it("limita duração e horário final quando suspenso", () => {
  const x = finish(t, 3000000);
  expect(x.duration).toBe(1500000);
  expect(x.end).toBe(1501000);
});
it("pausa, recuperação e retomada", () => {
  const paused = toggle(t, 2000);
  const restored = schema.parse(
    JSON.parse(JSON.stringify({ ...data, timer: paused })),
  ).timer!;
  expect(elapsed(restored, 8000)).toBe(1000);
  const resumed = toggle(restored, 9000);
  expect(finish(resumed, 10000)).toMatchObject({
    duration: 2000,
    paused: 7000,
  });
});
it("recupera sessão ativa", () =>
  expect(elapsed(schema.parse({ ...data, timer: t }).timer!, 91000)).toBe(
    90000,
  ));
it("finalizar em pausa não soma inatividade", () =>
  expect(finish(toggle(t, 5000), 9000).duration).toBe(4000));
it("crescente sem limite", () =>
  expect(finish(begin(data, null, "Crescente", 25, 0), 9000000).duration).toBe(
    9000000,
  ));
it("virada de semana e ano", () => {
  expect(monday("2027-01-03")).toBe("2026-12-28");
  expect(monday("2027-01-04")).toBe("2027-01-04");
});
it("move e redimensiona em quartos de hora", () => {
  expect(move(a, 22, "2026-12-15", false)).toMatchObject({
    start: 495,
    end: 555,
    day: "2026-12-15",
  });
  expect(move(a, 9, a.day, true).end).toBe(555);
});
it("separa simultâneos e libera colunas", () =>
  expect(
    columns([a, { ...a, start: 485 }, { ...a, start: 540, end: 550 }]).map(
      (x) => x.width,
    ),
  ).toEqual([2, 2, 1]));
it("exclusões preservam sessões", () => {
  const d = removeCategory({ ...data, sessions: [s] }, "c");
  expect(d.activities[0].category).toBeNull();
  expect(removeActivity(d, a.id).sessions[0]).toMatchObject({
    label: "Teste",
    activity: null,
  });
});
it("estatísticas calculadas", () =>
  expect(stats([s, s], [a])).toEqual({
    total: 120000,
    mean: 60000,
    done: 0,
    percent: 0,
    planned: 3600000,
  }));
it("dias produtivos, sábado opcional e mínimo acumulado", () => {
  const history = ["2026-12-11", "2026-12-14", "2026-12-14"].map((day) => ({
    ...s,
    day,
  }));
  const calc = (p = {}) =>
    streak(history, { ...initial.settings, ...p }, "2026-12-15");
  expect(calc().current).toBe(2);
  expect(calc({ sat: true }).current).toBe(1);
  expect(calc({ minimum: 2 }).list).toEqual(["2026-12-14"]);
});
it("detecta conflitos e bloqueia envio somente leitura", () => {
  expect(decision(true, true, false)).toBe("conflict");
  expect(decision(true, false, true)).toBe("keep");
  expect(decision(false, true, false)).toBe("pull");
  expect(decision(true, false, false)).toBe("push");
});
it("id estável no reenvio", () => {
  expect(eventId(a)).toMatch(/^[a-v0-9]+$/);
  expect(eventId({ ...a, title: "B" })).toBe(eventId(a));
});
it("importa em horário local e ignora fim de semana", () => {
  const remote = (day: string) =>
    fromEvent({
      id: "e",
      status: "confirmed",
      etag: "t",
      start: { dateTime: day + "T08:00:00" },
      end: { dateTime: day + "T09:00:00" },
    });
  expect(remote(a.day)?.start).toBe(480);
  expect(remote("2026-12-13")).toBeUndefined();
});
it("backup inválido não substitui a base", () =>
  expect(schema.safeParse({ ...data, activities: [a, a] }).success).toBe(
    false,
  ));
