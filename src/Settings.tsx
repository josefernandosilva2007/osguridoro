import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Pencil, Trash2, Plus } from "lucide-react";
import {
  removeCategory,
  schema,
  Settings as Pref,
  uid,
  initial,
  fmt,
  add,
} from "./domain";
import { get, native, prefs, save, set, toast, useApp } from "./store";
import { account, Calendar, calendars, run, writable } from "./sync";
import { Modal } from "./ui";
function Google() {
  const { d, week } = useApp(),
    s = d.sync,
    [items, list] = useState<Calendar[]>([]),
    [busy, wait] = useState(false);
  const change = (p: Partial<typeof s>) => save({ sync: { ...s, ...p } });
  async function refresh(connect = false) {
    wait(true);
    try {
      if (connect) await invoke("google", { q: { op: "connect" } });
      const all = await calendars(),
        id = account(all);
      if (!id || (s.account && id !== s.account)) {
        await invoke("google", { q: { op: "disconnect" } });
        throw Error(
          "Conecte a conta anterior ou desvincule-a antes de trocar.",
        );
      }
      list(all);
      if (connect) await change({ account: id });
    } catch (e) {
      toast("Google Agenda · " + String(e));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (s.account && native && navigator.onLine) void refresh();
  }, []);
  async function disconnect() {
    if (
      !confirm(
        "Desconectar a conta e remover os vínculos? As atividades locais e os eventos remotos serão preservados. Uma nova importação poderá criar cópias.",
      )
    )
      return;
    try {
      await invoke("google", { q: { op: "disconnect" } });
      await save({ sync: initial.sync, links: [] });
      list([]);
    } catch (e) {
      toast(String(e));
    }
  }
  return (
    <article>
      <h2>Google Agenda</h2>
      {!native ? (
        <p>Disponível no aplicativo Windows.</p>
      ) : (
        <>
          <div className="row">
            <button
              className="outline"
              disabled={busy}
              onClick={() => refresh(true)}
            >
              {busy
                ? "Aguardando autorização…"
                : s.account
                  ? "Reconectar"
                  : "Conectar com JSON OAuth"}
            </button>
            {s.account && <button onClick={disconnect}>Desconectar</button>}
          </div>
          {s.account && (
            <>
              <p>{s.account}</p>
              {items.map((c) => (
                <label className="row" key={c.id}>
                  <input
                    type="checkbox"
                    checked={s.selected.includes(c.id)}
                    onChange={(e) =>
                      change({
                        selected: e.target.checked
                          ? [...s.selected, c.id]
                          : s.selected.filter((x) => x !== c.id),
                        target:
                          !e.target.checked && s.target === c.id
                            ? ""
                            : s.target,
                      })
                    }
                  />
                  {c.summary}
                  {!writable(c) && " · somente leitura"}
                </label>
              ))}
              <label className="row">
                <input
                  type="checkbox"
                  checked={s.auto}
                  onChange={(e) => change({ auto: e.target.checked })}
                />
                Sincronizar a cada 5 minutos
              </label>
              <p className="note">
                Importa eventos com horário em dias úteis e envia alterações das
                atividades vinculadas. Exclusões precisam de revisão manual.
              </p>
              <button
                className="outline"
                disabled={!s.selected.length}
                onClick={() => run()}
              >
                Sincronizar agora
              </button>
              <label>
                Destino da exportação
                <select
                  value={s.target}
                  onChange={(e) => change({ target: e.target.value })}
                >
                  <option value="">Escolher calendário</option>
                  {items
                    .filter((c) => writable(c) && s.selected.includes(c.id))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.summary}
                      </option>
                    ))}
                </select>
              </label>
              <button
                className="outline"
                disabled={!s.target}
                onClick={() =>
                  confirm(
                    "Enviar títulos, descrições e horários das atividades sem vínculo desta semana ao Google?",
                  ) && run(true, true)
                }
              >
                Exportar de {fmt(week)} a {fmt(add(week, 4))}
              </button>
            </>
          )}
        </>
      )}
    </article>
  );
}
function Categories() {
  const d = useApp((s) => s.d),
    [cat, edit] = useState<(typeof d.categories)[number]>();
  return (
    <article>
      <div className="line">
        <h2>Categorias</h2>
        <button
          title="Nova categoria"
          onClick={() => edit({ id: uid(), name: "", color: "#cb534d" })}
        >
          <Plus />
          Nova
        </button>
      </div>
      {!d.categories.length && (
        <p className="note">
          Crie uma categoria para identificar atividades por nome e cor.
        </p>
      )}
      {d.categories.map((c) => (
        <div className="line" key={c.id}>
          <div className="row">
            <i style={{ background: c.color, width: 14, height: 14 }} />
            {c.name}
          </div>
          <div className="row">
            <button title="Editar categoria" onClick={() => edit(c)}>
              <Pencil />
            </button>
            <button
              title="Excluir categoria"
              onClick={() =>
                confirm(
                  "Excluir a categoria e manter as atividades sem categoria?",
                ) && save(removeCategory(d, c.id))
              }
            >
              <Trash2 />
            </button>
          </div>
        </div>
      ))}
      {cat && (
        <Modal title="Categoria" close={() => edit(undefined)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!cat.name.trim()) return;
              save({
                categories: [
                  ...d.categories.filter((x) => x.id !== cat.id),
                  { ...cat, name: cat.name.trim() },
                ],
              });
              edit(undefined);
            }}
          >
            <label>
              Nome
              <input
                required
                autoFocus
                value={cat.name}
                onChange={(e) => edit({ ...cat, name: e.target.value })}
              />
            </label>
            <label>
              Cor
              <input
                type="color"
                value={cat.color}
                onChange={(e) => edit({ ...cat, color: e.target.value })}
              />
            </label>
            <button className="primary">Salvar</button>
          </form>
        </Modal>
      )}
    </article>
  );
}
async function backup(exp: boolean) {
  const path = await invoke<string | null>("backup", {
    data: get().d,
    export: exp,
  });
  if (path) toast("Arquivo salvo em " + path);
}
async function restore() {
  try {
    const raw = await invoke("restore");
    if (!raw) return;
    const parsed = schema.safeParse(raw);
    if (!parsed.success) throw Error("Backup inválido ou incompatível.");
    if (
      !confirm(
        "Substituir todos os dados locais? Um backup de segurança será criado antes da restauração.",
      )
    )
      return;
    await backup(false);
    const d = parsed.data;
    await save({ ...d, sync: { ...d.sync, auto: false } });
    if (!get().error) {
      set({
        selected: d.timer?.activity ?? null,
        minutes: d.timer?.limit ? d.timer.limit / 60000 : d.settings.minutes,
        mode: d.timer?.mode ?? d.settings.mode,
        page: 0,
      });
      toast("Dados restaurados. Sincronização automática desativada.");
    }
  } catch (e) {
    toast(String(e));
  }
}
export default function Settings() {
  const { settings: p, timer } = useApp((s) => s.d);
  function flag(
    k: "sat" | "sun" | "notify" | "sound" | "reduce",
    text: string,
  ) {
    return (
      <label className="row">
        <input
          type="checkbox"
          checked={p[k]}
          onChange={(e) => prefs({ [k]: e.target.checked })}
        />
        {text}
      </label>
    );
  }
  function number(
    k: "from" | "to" | "minutes" | "minimum",
    text: string,
    min: number,
    max: number,
  ) {
    return (
      <label>
        {text}
        <input
          key={p[k]}
          type="number"
          min={min}
          max={max}
          defaultValue={p[k]}
          onBlur={(e) => {
            const n = e.target.valueAsNumber;
            if (!Number.isInteger(n) || n < min || n > max) {
              e.target.value = String(p[k]);
              toast("Use um valor entre " + min + " e " + max);
              return;
            }
            prefs({ [k]: n });
            if (k === "minutes" && !timer) set({ minutes: n });
          }}
        />
      </label>
    );
  }
  return (
    <section className="settings">
      <div>
        <article>
          <h2>Aparência</h2>
          <label>
            Tema
            <select
              value={p.theme}
              onChange={(e) =>
                prefs({ theme: e.target.value as Pref["theme"] })
              }
            >
              {["Escuro", "Claro", "Sistema"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {flag("reduce", "Reduzir movimento")}
        </article>
        <article>
          <h2>Foco</h2>
          <div className="row">
            {number("minutes", "Minutos padrão", 1, 999)}
            <label>
              Modo padrão
              <select
                value={p.mode}
                onChange={(e) => {
                  const mode = e.target.value as Pref["mode"];
                  prefs({ mode });
                  if (!timer) set({ mode });
                }}
              >
                <option>Regressivo</option>
                <option>Crescente</option>
              </select>
            </label>
          </div>
          {flag("sound", "Aviso sonoro")}
          {flag("notify", "Notificações do Windows")}
        </article>
        <article>
          <h2>Planner</h2>
          <div className="row">
            {number("from", "Hora inicial", 0, p.to - 1)}
            {number("to", "Hora final", p.from + 1, 24)}
          </div>
        </article>
        <Categories />
      </div>
      <div>
        <article>
          <h2>Sequência</h2>
          {number(
            "minimum",
            "Mínimo diário em minutos (0 = uma sessão)",
            0,
            1440,
          )}
          <div className="row">
            {flag("sat", "Sábados")}
            {flag("sun", "Domingos")}
          </div>
        </article>
        <Google />
        <article>
          <h2>Dados locais</h2>
          {native ? (
            <div className="row">
              <button
                className="outline"
                onClick={() => backup(false).catch((e) => toast(String(e)))}
              >
                Criar backup
              </button>
              <button
                className="outline"
                onClick={() => backup(true).catch((e) => toast(String(e)))}
              >
                Exportar JSON
              </button>
              <button onClick={restore}>Restaurar backup</button>
            </div>
          ) : (
            <p>Backup disponível no aplicativo Windows.</p>
          )}
        </article>
      </div>
    </section>
  );
}
