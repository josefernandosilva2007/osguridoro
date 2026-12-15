import { invoke } from "@tauri-apps/api/core";
import {
  Activity,
  add,
  date,
  Data,
  hm,
  removeActivity,
  uid,
  weekday,
} from "./domain";
import { get, native, save, toast } from "./store";
type Link = Data["links"][number];
export type Calendar = {
  id: string;
  summary: string;
  accessRole: string;
  primary?: boolean;
};
type Event = {
  id: string;
  etag: string;
  status: string;
  summary?: string;
  description?: string;
  start?: { dateTime?: string };
  end?: { dateTime?: string };
  locked?: boolean;
  extendedProperties?: { private?: { osguridoro?: string } };
};
export const writable = (c: Calendar) =>
  ["writer", "owner"].includes(c.accessRole);
export const fingerprint = (a: Activity) =>
  JSON.stringify([a.title, a.description, a.day, a.start, a.end]);
export const eventId = (a: Activity) => "05" + a.id.replaceAll("-", "");
export const decision = (local: boolean, remote: boolean, readonly: boolean) =>
  local && remote
    ? "conflict"
    : remote
      ? "pull"
      : local && !readonly
        ? "push"
        : "keep";
export function fromEvent(e: Event): Activity | undefined {
  if (!e.start?.dateTime || !e.end?.dateTime || e.status === "cancelled")
    return;
  const a = new Date(e.start.dateTime),
    b = new Date(e.end.dateTime),
    day = date(a);
  const start = a.getHours() * 60 + a.getMinutes(),
    end =
      date(b) === day
        ? b.getHours() * 60 + b.getMinutes()
        : date(b) === add(day, 1) && !b.getHours() && !b.getMinutes()
          ? 1440
          : 0;
  if (weekday(day) > 4 || end <= start) return;
  return {
    id: uid(),
    title: e.summary || "Sem título",
    description: e.description || "",
    day,
    start,
    end,
    category: null,
    status: "Pendente",
  };
}
function body(a: Activity) {
  const time = (min: number) => ({
    dateTime: new Date(
      (min === 1440 ? add(a.day, 1) : a.day) + "T" + hm(min % 1440),
    ).toISOString(),
  });
  return {
    summary: a.title,
    description: a.description,
    start: time(a.start),
    end: time(a.end),
    extendedProperties: { private: { osguridoro: a.id } },
  };
}
type Query = Record<string, unknown>;
async function api<T>(q: Query, allowed: number[] = []): Promise<T> {
  const r = await invoke<{ status: number; body: T }>("google", { q });
  if (r.status >= 300 && !allowed.includes(r.status))
    throw Error(
      r.status === 412
        ? "O evento mudou no Google. Sincronize novamente."
        : "Google Agenda · erro " +
            r.status +
            ". Confira as permissões e a conexão.",
    );
  return r.status >= 300 ? (null as T) : r.body;
}
async function list<T>(op: string, calendar?: string, params: Query = {}) {
  let pageToken: string | undefined,
    items: T[] = [];
  do {
    const page: { items?: T[]; nextPageToken?: string } = await api({
      op,
      calendar,
      params: { ...params, pageToken },
    });
    items.push(...(page.items || []));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return items;
}
export const calendars = () => list<Calendar>("calendars");
export const account = (c: Calendar[]) => c.find((x) => x.primary)?.id || "";
let busy = false;
export async function run(manual = true, exportWeek = false) {
  if (busy) return toast("Sincronização já em andamento.");
  busy = true;
  try {
    const { d: original, week } = get(),
      { sync } = original;
    const all = await calendars();
    if (!sync.account || account(all) !== sync.account)
      throw Error("Conecte a conta vinculada ao planejamento.");
    let pending = false;
    for (const calendar of sync.selected) {
      const c = all.find((c) => c.id === calendar);
      if (!c) {
        pending = true;
        continue;
      }
      const from = add(week, -28),
        to = add(week, 63);
      const events = await list<Event>("get", calendar, {
        singleEvents: "true",
        maxResults: "2500",
        timeMin: new Date(from + "T00:00").toISOString(),
        timeMax: new Date(to + "T00:00").toISOString(),
      });
      const map = new Map(events.map((e) => [e.id, e]));
      function state() {
        const d = get().d;
        if (d.sync !== sync)
          throw Error("Configuração alterada. Sincronize novamente.");
        return d;
      }
      function link(l: Link, a?: Activity) {
        const d = state();
        return save({
          links: [...d.links.filter((x) => x.id !== l.id), l],
          ...(a
            ? { activities: [...d.activities.filter((x) => x.id !== a.id), a] }
            : {}),
        });
      }
      function unlink(l: Link, remove = false) {
        const d = remove ? removeActivity(state(), l.id) : state();
        return save({ ...d, links: d.links.filter((x) => x.id !== l.id) });
      }
      for (const l of state().links.filter((x) => x.calendar === calendar)) {
        const event = l.event;
        const e =
          map.get(event) ??
          (await api<Event | null>({ op: "get", calendar, event }, [404, 410]));
        map.delete(event);
        const a = state().activities.find((x) => x.id === l.id);
        if (!e || e.status === "cancelled") {
          if (!a) {
            await unlink(l);
            continue;
          }
          if (!manual) {
            pending = true;
            continue;
          }
          const del = confirm(
            "Evento ausente no Google: " +
              a.title +
              ". Excluir também a atividade local? Cancelar mantém uma cópia local desvinculada.",
          );
          await unlink(l, del);
          continue;
        }
        const ro = !writable(c) || !!e.locked;
        if (l.deleted || !a) {
          if (!manual) {
            pending = true;
            continue;
          }
          if (
            !ro &&
            confirm(
              "Excluir também no Google “" +
                e.summary +
                "”" +
                (e.etag !== l.etag ? " (alterado remotamente)" : "") +
                "? Cancelar restaura na agenda local.",
            )
          ) {
            await api({ op: "delete", calendar, event, etag: e.etag });
            await unlink(l);
          } else {
            const remote = fromEvent(e);
            if (remote)
              await link(
                {
                  ...l,
                  etag: e.etag,
                  readonly: ro,
                  deleted: false,
                  base: fingerprint(remote),
                },
                { ...remote, id: l.id },
              );
            else pending = true;
          }
          continue;
        }
        const remote = fromEvent(e);
        if (!remote) {
          pending = true;
          continue;
        }
        let action = decision(fingerprint(a) !== l.base, e.etag !== l.etag, ro);
        if (action === "conflict") {
          if (!manual) {
            pending = true;
            continue;
          }
          if (
            confirm("Conflito em “" + a.title + "”. Usar a versão do Google?")
          )
            action = "pull";
          else if (
            !ro &&
            confirm("Substituir o evento do Google pela versão local?")
          )
            action = "push";
          else {
            pending = true;
            continue;
          }
        }
        if (action === "push") {
          const updated = await api<Event>({
            op: "update",
            calendar,
            event,
            etag: e.etag,
            body: body(a),
          });
          await link({
            ...l,
            readonly: ro,
            base: fingerprint(a),
            etag: updated.etag,
          });
        } else if (action === "pull")
          await link(
            { ...l, readonly: ro, base: fingerprint(remote), etag: e.etag },
            { ...remote, id: a.id, category: a.category, status: a.status },
          );
        else if (ro !== l.readonly) await link({ ...l, readonly: ro });
      }
      const added: Activity[] = [],
        newLinks: Link[] = [];
      for (const e of map.values()) {
        const a = fromEvent(e);
        if (!a) continue;
        const prior = e.extendedProperties?.private?.osguridoro
          ? state().activities.find(
              (x) =>
                x.id === e.extendedProperties?.private?.osguridoro &&
                eventId(x) === e.id &&
                !state().links.some((l) => l.id === x.id),
            )
          : undefined;
        const id = prior?.id ?? a.id;
        newLinks.push({
          id,
          calendar,
          event: e.id,
          readonly: !writable(c) || !!e.locked,
          etag: e.etag,
          base: fingerprint(a),
        });
        if (!prior) added.push(a);
      }
      if (newLinks.length)
        await save({
          links: [...state().links, ...newLinks],
          activities: [...state().activities, ...added],
        });
      if (exportWeek && calendar === sync.target && writable(c)) {
        for (const a of original.activities.filter(
          (a) => a.day >= week && a.day < add(week, 5),
        )) {
          if (
            state().links.some((l) => l.id === a.id) ||
            !state().activities.includes(a)
          )
            continue;
          const event = eventId(a);
          const e = await api<Event>({
            op: "insert",
            calendar,
            body: { ...body(a), id: event },
          });
          await link({
            id: a.id,
            calendar,
            event: e.id,
            readonly: false,
            etag: e.etag,
            base: fingerprint(a),
          });
        }
      }
    }
    if (pending)
      toast("Há alterações pendentes. Revise pela sincronização manual.");
    else if (manual) toast("Sincronização concluída.");
  } catch (e) {
    toast("Sincronização interrompida. " + String(e));
  } finally {
    busy = false;
  }
}
export function autoSync() {
  const s = get().d.sync;
  if (native && s.auto && s.account && s.selected.length && navigator.onLine)
    void run(false);
}
