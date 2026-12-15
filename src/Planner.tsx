import { useRef, useState, PointerEvent } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Trash2,
  Play,
  Check,
} from "lucide-react";
import {
  Activity,
  add,
  columns,
  date,
  days,
  duration,
  fmt,
  hm,
  mins,
  monday,
  move,
  pad,
  removeActivity,
  stats,
  sum,
  uid,
  weekday,
} from "./domain";
import { get, play, save, set, toast, useApp } from "./store";
import { Modal } from "./ui";
function put(a: Activity) {
  const { activities, settings } = get().d;
  if (a.start < settings.from * 60 || a.end > settings.to * 60)
    toast("Atividade fora do horário padrão. Use Ver 24h para consultar.");
  save({ activities: [...activities.filter((x) => x.id !== a.id), a] });
}
const close = () => set({ editing: undefined });
function Editor({ item }: { item: Activity }) {
  const [a, update] = useState(item),
    [error, warn] = useState("");
  const { d } = useApp(),
    exists = d.activities.some((x) => x.id === a.id),
    ro = d.links.some((l) => l.id === a.id && l.readonly);
  const patch = (p: Partial<Activity>) => update({ ...a, ...p }),
    sessions = d.sessions.filter((s) => s.activity === a.id);
  function commit(focus = false) {
    if (
      !a.title.trim() ||
      !a.day ||
      weekday(a.day) > 4 ||
      !(a.end > a.start && a.start >= 0 && a.end <= 1440)
    )
      return warn(
        "Preencha o título, escolha um dia útil e confira os horários.",
      );
    if (!ro) put({ ...a, title: a.title.trim() });
    set({ editing: undefined, week: monday(a.day) });
    if (focus) {
      set({ page: 0, selected: a.id });
      play();
    }
  }
  return (
    <Modal title={exists ? "Atividade" : "Nova atividade"} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          commit();
        }}
      >
        {ro && <small>Google · somente leitura</small>}
        <fieldset disabled={ro}>
          <label>
            Título
            <input
              required
              autoFocus
              value={a.title}
              onChange={(e) => patch({ title: e.target.value })}
            />
          </label>
          <label>
            Descrição
            <textarea
              rows={2}
              value={a.description}
              onChange={(e) => patch({ description: e.target.value })}
            />
          </label>
          <div className="row">
            <label>
              Data
              <input
                type="date"
                required
                value={a.day}
                onChange={(e) => patch({ day: e.target.value })}
              />
            </label>
            <label>
              Início
              <input
                type="time"
                required
                value={Number.isFinite(a.start) ? hm(a.start) : ""}
                onChange={(e) => patch({ start: mins(e.target.value) })}
              />
            </label>
            <label>
              Fim
              <input
                type="time"
                required
                value={Number.isFinite(a.end) ? hm(a.end % 1440) : ""}
                onChange={(e) =>
                  patch({
                    end:
                      e.target.value === "00:00" ? 1440 : mins(e.target.value),
                  })
                }
              />
            </label>
          </div>
          <div className="row">
            <label>
              Categoria
              <select
                value={a.category ?? ""}
                onChange={(e) => patch({ category: e.target.value || null })}
              >
                <option value="">Sem categoria</option>
                {d.categories.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Status
              <select
                value={a.status}
                onChange={(e) =>
                  patch({ status: e.target.value as Activity["status"] })
                }
              >
                {["Pendente", "Em andamento", "Concluída"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
        </fieldset>
        <div className="note">
          {duration(sum(sessions))} de{" "}
          {duration(Math.max(0, a.end - a.start) || 0)} planejados ·{" "}
          {sessions.length} sessões
        </div>
        {sessions.length > 0 && (
          <details>
            <summary>Histórico de foco</summary>
            {sessions.map((s) => (
              <p key={s.id}>
                {fmt(s.day)} · {new Date(s.start).toLocaleTimeString("pt-BR")} ·{" "}
                {duration(s.duration)} · {s.mode}
              </p>
            ))}
          </details>
        )}
        {error && <p className="danger">{error}</p>}
        <div className="row">
          {exists && (
            <>
              {!ro && (
                <button
                  title="Excluir"
                  type="button"
                  onClick={() => {
                    if (
                      confirm(
                        "Excluir atividade? As sessões serão preservadas.",
                      )
                    ) {
                      save(removeActivity(d, a.id));
                      close();
                    }
                  }}
                >
                  <Trash2 />
                </button>
              )}
              <button
                title="Duplicar"
                type="button"
                onClick={() => update({ ...a, id: uid(), status: "Pendente" })}
              >
                <Copy />
              </button>
            </>
          )}
          <button
            type="button"
            disabled={!!d.timer}
            title={
              d.timer ? "Finalize a sessão atual" : "Salvar e iniciar foco"
            }
            onClick={() => commit(true)}
          >
            <Play />
            Focar
          </button>
          {!ro && (
            <button className="primary" style={{ marginLeft: "auto" }}>
              Salvar
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
type Drag = {
  a: Activity;
  x: number;
  y: number;
  resize: boolean;
  colWidth: number;
};
export default function Planner() {
  const { d, week, editing } = useApp(),
    { from, to } = d.settings;
  const range = days(week, 5),
    items = d.activities.filter((a) => range.includes(a.day)),
    s = stats(
      d.sessions.filter((s) => range.includes(s.day)),
      items,
    );
  const [newItem, draft] = useState<Activity>(),
    [preview, show] = useState<Activity>(),
    drag = useRef<Drag | null>(null);
  const [full, expand] = useState(false),
    lo = (full ? 0 : from) * 60,
    hi = (full ? 24 : to) * 60;
  function create(day: string, start: number): Activity {
    return {
      id: uid(),
      title: "",
      day,
      description: "",
      category: null,
      start,
      end: Math.min(1440, start + 60),
      status: "Pendente",
    };
  }
  function duplicate() {
    const prev = add(week, -7),
      original = d.activities.filter((a) => monday(a.day) === prev);
    if (!original.length) return toast("A semana anterior está vazia.");
    if (
      confirm(
        "Adicionar " + original.length + " atividades da semana anterior?",
      )
    )
      save({
        activities: [
          ...d.activities,
          ...original.map((a) => ({
            ...a,
            id: uid(),
            day: add(a.day, 7),
            status: "Pendente" as const,
          })),
        ],
      });
  }
  function pointer(e: PointerEvent<HTMLButtonElement>) {
    const r = drag.current;
    if (!r || (Math.hypot(e.clientX - r.x, e.clientY - r.y) < 4 && !preview))
      return;
    const idx = Math.min(
      4,
      Math.max(
        0,
        weekday(r.a.day) + Math.round((e.clientX - r.x) / r.colWidth),
      ),
    );
    show(move(r.a, (e.clientY - r.y) / 1.2, range[idx], r.resize));
  }
  const current = d.activities.find((a) => a.id === editing);
  return (
    <section className="planner">
      <div className="line title">
        <div className="row">
          <button
            title="Semana anterior"
            onClick={() => set({ week: add(week, -7) })}
          >
            <ChevronLeft />
          </button>
          <h2>
            {fmt(week)} — {fmt(range[4])}
          </h2>
          <button
            title="Próxima semana"
            onClick={() => set({ week: add(week, 7) })}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="row">
          <button onClick={() => set({ week: monday(date()) })}>Hoje</button>
          <input
            aria-label="Ir para data"
            type="date"
            value={week}
            onChange={(e) =>
              e.target.value && set({ week: monday(e.target.value) })
            }
          />
          <button title="Duplicar semana anterior" onClick={duplicate}>
            <Copy />
          </button>
          <button className="primary" onClick={() => set({ editing: "new" })}>
            <Plus />
            Atividade
          </button>
        </div>
      </div>
      <div className="line progress">
        <div>
          <b>
            {pad(s.done)} / {pad(items.length)}
          </b>{" "}
          concluídas · {s.percent}%
        </div>
        <button onClick={() => expand(!full)}>
          {full ? "Horário padrão" : "Ver 24h"}
        </button>
        <div>
          {duration(s.planned)} planejados · {duration(s.total)} de foco
        </div>
      </div>
      <div className="agenda">
        <div className="grid weekdays">
          <div />
          {range.map((day, i) => (
            <div key={day} className={day === date() ? "danger" : ""}>
              {["SEG", "TER", "QUA", "QUI", "SEX"][i]} <b>{day.slice(-2)}</b>
            </div>
          ))}
        </div>
        <div className="grid" style={{ height: (hi - lo) * 1.2 }}>
          <div>
            {Array.from({ length: (hi - lo) / 60 }, (_, i) => (
              <small className="hour" key={i}>
                {hm(lo + i * 60)}
              </small>
            ))}
          </div>
          {range.map((day) => (
            <div
              className="day"
              key={day}
              onClick={(e) => {
                if (e.target !== e.currentTarget) return;
                const start =
                  lo +
                  Math.floor(
                    (e.clientY - e.currentTarget.getBoundingClientRect().top) /
                      18,
                  ) *
                    15;
                draft(create(day, start));
                set({ editing: "draft" });
              }}
            >
              {columns(
                items.filter(
                  (a) => a.day === day && a.end > lo && a.start < hi,
                ),
              ).map(({ a, lane, width }) => {
                const cat = d.categories.find((c) => c.id === a.category),
                  ro = d.links.some((l) => l.id === a.id && l.readonly);
                return (
                  <button
                    key={a.id}
                    className="event"
                    title={
                      a.title +
                      " · " +
                      hm(a.start) +
                      "–" +
                      hm(a.end) +
                      " · " +
                      a.status
                    }
                    style={
                      {
                        top: (Math.max(a.start, lo) - lo) * 1.2,
                        height: Math.max(
                          15,
                          (Math.min(a.end, hi) - Math.max(a.start, lo)) * 1.2 -
                            2,
                        ),
                        left: (lane * 100) / width + "%",
                        width: "calc(" + 100 / width + "% - 2px)",
                        opacity: preview?.id === a.id ? 0.3 : 1,
                        "--cat": cat?.color || "var(--accent)",
                      } as React.CSSProperties
                    }
                    onPointerDown={(e) => {
                      if (ro || e.button !== 0) return;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      drag.current = {
                        a,
                        x: e.clientX,
                        y: e.clientY,
                        resize: (e.target as Element).tagName === "I",
                        colWidth: e.currentTarget.parentElement!.clientWidth,
                      };
                    }}
                    onPointerMove={pointer}
                    onPointerCancel={() => {
                      drag.current = null;
                      show(undefined);
                    }}
                    onPointerUp={() => {
                      if (preview) put(preview);
                      else set({ editing: a.id });
                      drag.current = null;
                      show(undefined);
                    }}
                    onClick={(e) => {
                      if (!e.detail) set({ editing: a.id });
                    }}
                  >
                    <b>
                      {a.status === "Concluída" ? (
                        <Check />
                      ) : a.status === "Em andamento" ? (
                        "● "
                      ) : (
                        ""
                      )}
                      {a.title}
                    </b>
                    <span>
                      {hm(a.start)} – {hm(a.end)}
                    </span>
                    <span>{cat?.name}</span>
                    {!ro && <i />}
                  </button>
                );
              })}
              {preview?.day === day && (
                <div
                  className="ghost"
                  style={{
                    top: (preview.start - lo) * 1.2,
                    height: (preview.end - preview.start) * 1.2,
                  }}
                >
                  {hm(preview.start)} – {hm(preview.end)}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      {editing && (
        <Editor
          key={editing}
          item={
            current ??
            (editing === "draft"
              ? newItem!
              : create(range.includes(date()) ? date() : week, lo))
          }
        />
      )}
    </section>
  );
}
