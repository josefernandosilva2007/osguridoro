import { create } from "zustand";
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  initial,
  schema,
  Data,
  Settings,
  begin,
  elapsed,
  finish,
  toggle,
  date,
  monday,
} from "./domain";
export const native = isTauri();
type State = {
  d: Data;
  page: number;
  week: string;
  selected: string | null;
  mode: Settings["mode"];
  minutes: number;
  toast: string;
  error: string;
  editing?: string;
};
export const useApp = create<State>(() => ({
  d: initial,
  page: 0,
  week: monday(date()),
  selected: null,
  mode: "Regressivo",
  minutes: 25,
  toast: "",
  error: "",
}));
export const set = useApp.setState,
  get = useApp.getState;
let timeout: number;
export function toast(toast: string) {
  set({ toast });
  clearTimeout(timeout);
  timeout = window.setTimeout(() => set({ toast: "" }), 3800);
}
export async function load() {
  const value = native
    ? await invoke("load")
    : JSON.parse(localStorage.getItem("osg") || "null");
  const d = value ? schema.parse(value) : initial;
  set({
    d,
    selected: d.timer?.activity ?? null,
    minutes: d.timer?.limit ? d.timer.limit / 60000 : d.settings.minutes,
    mode: d.timer?.mode ?? d.settings.mode,
  });
  if (d.timer)
    toast(d.timer.pause ? "Sessão pausada recuperada" : "Sessão recuperada");
  check();
}
let queue = Promise.resolve();
export function save(change: Partial<Data>) {
  const d = { ...get().d, ...change };
  set({ d });
  queue = queue
    .then(async () => {
      if (native) await invoke("save", { data: d });
      else localStorage.setItem("osg", JSON.stringify(d));
      set({ error: "" });
    })
    .catch((e) =>
      set({ error: "Falha ao salvar. Exporte um backup. " + String(e) }),
    );
  return queue;
}
export function prefs(p: Partial<Settings>) {
  save({ settings: { ...get().d.settings, ...p } });
}
export function play() {
  if (check()) return;
  const { d, selected, mode, minutes } = get();
  const timer = d.timer ? toggle(d.timer) : begin(d, selected, mode, minutes);
  save({
    timer,
    activities: d.activities.map((a) =>
      a.id === timer.activity &&
      !d.links.some((l) => l.id === a.id && l.readonly) &&
      a.status === "Pendente"
        ? { ...a, status: "Em andamento" }
        : a,
    ),
  });
}
export function complete() {
  const { timer, sessions, settings } = get().d;
  if (!timer) return;
  const s = finish(timer);
  if (!s.duration) return;
  save({ sessions: [...sessions, s], timer: null });
  toast("Sessão concluída e registrada.");
  if (timer.limit && s.duration === timer.limit && native)
    invoke("alert_done", {
      id: timer.id,
      sound: settings.sound,
      notify: settings.notify,
    }).catch(() => toast("Não foi possível emitir o aviso."));
}
export function check() {
  const { timer } = get().d;
  if (timer?.limit && elapsed(timer) >= timer.limit) {
    complete();
    return true;
  }
  return false;
}
export function reset() {
  if (confirm("Descartar o tempo desta sessão e zerar o relógio?"))
    save({ timer: null });
}
