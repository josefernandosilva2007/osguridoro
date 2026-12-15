import { z } from "zod";
export const pad = (n: number) => String(n).padStart(2, "0");
export const date = (d = new Date()) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
export const local = (day: string) => new Date(day + "T12:00:00");
export function add(day: string, n: number) {
  const d = local(day);
  d.setDate(d.getDate() + n);
  return date(d);
}
export const weekday = (day: string) => (local(day).getDay() + 6) % 7;
export const monday = (day: string) => add(day, -weekday(day));
export const days = (day: string, n: number) =>
  Array.from({ length: n }, (_, i) => add(day, i));
export const fmt = (
  day: string,
  options: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short" },
) => local(day).toLocaleDateString("pt-BR", options).replaceAll(".", "");
export const hm = (n: number) => pad(Math.floor(n / 60)) + ":" + pad(n % 60);
export const mins = (s: string) =>
  Number(s.slice(0, 2)) * 60 + Number(s.slice(-2));
export const duration = (ms: number) => {
  const n = Math.floor(ms / 60000);
  return n < 1 && ms > 0
    ? Math.floor(ms / 1000) + "s"
    : n >= 60
      ? Math.floor(n / 60) + "h " + pad(n % 60) + "min"
      : n + "min";
};
export const uid = () => crypto.randomUUID();
const str = z.string(),
  id = str.min(1),
  num = z.number().int().nonnegative(),
  mode = z.enum(["Regressivo", "Crescente"]),
  color = str.regex(/^#[0-9a-f]{6}$/i),
  length = num.min(1).max(999);
const activity = z
  .object({
    id,
    title: id,
    description: str,
    day: z.iso.date(),
    start: num,
    end: num.max(1440),
    category: id.nullable(),
    status: z.enum(["Pendente", "Em andamento", "Concluída"]),
  })
  .refine((a) => a.end > a.start && weekday(a.day) < 5);
const running = z.object({
  id,
  start: num,
  paused: num,
  pause: num.nullable(),
  limit: num,
  mode,
  activity: id.nullable(),
  title: str,
  category: id.nullable(),
  label: str,
});
const session = running.extend({
  end: num,
  duration: num.positive(),
  day: z.iso.date(),
  status: z.literal("Concluída"),
});
const settings = z
  .object({
    theme: z.enum(["Escuro", "Claro", "Sistema"]),
    minutes: length,
    mode,
    from: num.max(23),
    to: num.max(24),
    minimum: num.max(1440),
    sat: z.boolean(),
    sun: z.boolean(),
    sound: z.boolean(),
    notify: z.boolean(),
    reduce: z.boolean(),
    compact: z.boolean(),
  })
  .refine((s) => s.to > s.from);
export const schema = z
  .object({
    version: z.literal(1),
    settings,
    categories: z.array(z.object({ id, name: id, color })),
    activities: z.array(activity),
    sessions: z.array(session),
    timer: running.nullable(),
    links: z.array(
      z.object({
        id,
        calendar: id,
        event: id,
        etag: str,
        base: str,
        readonly: z.boolean(),
        deleted: z.boolean().optional(),
      }),
    ),
    sync: z.object({
      selected: z.array(id),
      target: str,
      auto: z.boolean(),
      account: str,
    }),
  })
  .refine((d) => {
    const unique = (list: { id: string }[]) =>
      new Set(list.map((x) => x.id)).size === list.length;
    if (
      new Set(d.links.map((l) => JSON.stringify([l.calendar, l.event])))
        .size !== d.links.length
    )
      return false;
    if (
      d.timer &&
      (d.sessions.some((s) => s.id === d.timer!.id) ||
        (d.timer.activity &&
          !d.activities.some((a) => a.id === d.timer!.activity)))
    )
      return false;
    return (
      [d.categories, d.activities, d.sessions, d.links].every(unique) &&
      d.activities.every(
        (a) => !a.category || d.categories.some((c) => c.id === a.category),
      ) &&
      d.sessions.every(
        (s) => !s.activity || d.activities.some((a) => a.id === s.activity),
      )
    );
  });
export type Data = z.infer<typeof schema>;
export type Activity = z.infer<typeof activity>;
export type Timer = z.infer<typeof running>;
export type Session = z.infer<typeof session>;
export type Settings = Data["settings"];
export const initial: Data = {
  version: 1,
  settings: {
    theme: "Escuro",
    minutes: 25,
    mode: "Regressivo",
    from: 7,
    to: 22,
    minimum: 0,
    sat: false,
    sun: false,
    sound: true,
    notify: true,
    reduce: false,
    compact: false,
  },
  categories: [],
  activities: [],
  sessions: [],
  timer: null,
  links: [],
  sync: { selected: [], target: "", auto: false, account: "" },
};
export function begin(
  d: Data,
  activity: string | null,
  mode: Timer["mode"],
  minutes: number,
  now = Date.now(),
): Timer {
  const a = d.activities.find((a) => a.id === activity),
    c = d.categories.find((c) => c.id === a?.category);
  return {
    id: uid(),
    activity: a?.id ?? null,
    category: c?.id ?? null,
    title: a?.title ?? "Sessão livre",
    label: c?.name ?? "Sem categoria",
    mode,
    limit: mode === "Regressivo" ? minutes * 60000 : 0,
    start: now,
    paused: 0,
    pause: null,
  };
}
export const elapsed = (t: Timer, now = Date.now()) =>
  Math.max(0, (t.pause ?? now) - t.start - t.paused);
export function toggle(t: Timer, now = Date.now()): Timer {
  return t.pause === null
    ? { ...t, pause: now }
    : { ...t, paused: t.paused + Math.max(0, now - t.pause), pause: null };
}
export function finish(t: Timer, now = Date.now()): Session {
  const duration = Math.min(elapsed(t, now), t.limit || Infinity),
    end = t.limit && duration === t.limit ? t.start + t.paused + duration : now;
  return {
    ...t,
    duration,
    end,
    day: date(new Date(end)),
    pause: null,
    paused: Math.max(0, end - t.start - duration),
    status: "Concluída",
  };
}
export function removeCategory(d: Data, id: string) {
  return {
    ...d,
    categories: d.categories.filter((c) => c.id !== id),
    activities: d.activities.map((a) =>
      a.category === id ? { ...a, category: null } : a,
    ),
  };
}
export function removeActivity(d: Data, id: string): Data {
  return {
    ...d,
    activities: d.activities.filter((a) => a.id !== id),
    sessions: d.sessions.map((s) =>
      s.activity === id ? { ...s, activity: null } : s,
    ),
    timer: d.timer?.activity === id ? { ...d.timer, activity: null } : d.timer,
    links: d.links.map((l) => (l.id === id ? { ...l, deleted: true } : l)),
  };
}
export const sum = (s: Session[]) => s.reduce((n, x) => n + x.duration, 0);
export function stats(s: Session[], a: Activity[]) {
  const total = sum(s),
    done = a.filter((x) => x.status === "Concluída").length;
  return {
    total,
    done,
    mean: s.length ? total / s.length : 0,
    percent: a.length ? Math.round((done * 100) / a.length) : 0,
    planned: a.reduce((n, x) => n + x.end - x.start, 0) * 60000,
  };
}
export function byDay(s: Session[]) {
  const map: Record<string, number> = {};
  for (const x of s) map[x.day] = (map[x.day] || 0) + x.duration;
  return map;
}
export function streak(s: Session[], pref: Settings, today = date()) {
  const totals = byDay(s),
    valid = (d: string) =>
      weekday(d) < 5 || (weekday(d) === 5 ? pref.sat : pref.sun);
  const list = Object.keys(totals)
    .filter((d) => valid(d) && d <= today && totals[d] >= pref.minimum * 60000)
    .sort();
  function prev(day: string) {
    do {
      day = add(day, -1);
    } while (!valid(day));
    return day;
  }
  let current = 0,
    best = 0,
    last = "";
  for (const day of list) {
    current = last === prev(day) ? current + 1 : 1;
    best = Math.max(best, current);
    last = day;
  }
  return {
    current: last === today || last === prev(today) ? current : 0,
    best,
    list,
  };
}
export function move(a: Activity, delta: number, day: string, resize: boolean) {
  const snap = (v: number) => Math.round(v / 15) * 15;
  if (resize)
    return {
      ...a,
      end: Math.min(
        1440,
        Math.max(Math.ceil((a.start + 1) / 15) * 15, snap(a.end + delta)),
      ),
    };
  const length = a.end - a.start,
    start = Math.max(
      0,
      Math.min(Math.floor((1440 - length) / 15) * 15, snap(a.start + delta)),
    );
  return { ...a, day, start, end: start + length };
}
export function columns(items: Activity[]) {
  const out: { a: Activity; lane: number; width: number }[] = [];
  let group: typeof out = [],
    ends: number[] = [];
  for (const a of [...items].sort((a, b) => a.start - b.start)) {
    if (ends.every((t) => t <= a.start)) {
      group = [];
      ends = [];
    }
    let lane = ends.findIndex((t) => t <= a.start);
    if (lane < 0) lane = ends.length;
    ends[lane] = a.end;
    const item = { a, lane, width: 1 };
    group.push(item);
    out.push(item);
    for (const m of group) m.width = ends.length;
  }
  return out;
}
