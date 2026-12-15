import { useEffect, useState, useRef } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Square,
  ChevronDown,
  Pencil,
  Timer,
  Hourglass,
  Crosshair,
} from "lucide-react";
import { useApp, set, play, complete, reset } from "./store";
import { duration, elapsed, fmt, pad, sum, Timer as Run } from "./domain";
import { Modal } from "./ui";
function Plate({ value }: { value: string }) {
  const old = useRef(value);
  useEffect(() => {
    old.current = value;
  }, [value]);
  return (
    <div
      className="plate"
      style={
        value.length > 3
          ? ({ "--digits": 67 / value.length + "cqw" } as React.CSSProperties)
          : undefined
      }
    >
      <span>{value}</span>
      {old.current !== value && (
        <div key={value} className="motion">
          <span>{old.current}</span>
          <span>{value}</span>
        </div>
      )}
      <i />
      <b />
    </div>
  );
}
export function Clock({ mini = false }: { mini?: boolean }) {
  const t = useApp((s) => s.d.timer),
    minutes = useApp((s) => s.minutes),
    mode = useApp((s) => s.mode);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!t || t.pause !== null) return;
    let h: number;
    function update() {
      tick(Date.now());
      h = window.setTimeout(update, 1005 - (elapsed(t as Run) % 1000));
    }
    update();
    return () => clearTimeout(h);
  }, [t]);
  const n = t
    ? Math.max(
        0,
        t.limit
          ? Math.ceil((t.limit - elapsed(t)) / 1000)
          : Math.floor(elapsed(t) / 1000),
      )
    : mode === "Regressivo"
      ? minutes * 60
      : 0;
  const a = pad(Math.floor(n / 60)),
    b = pad(n % 60);
  return mini ? (
    <>
      {a}:{b}
    </>
  ) : (
    <div
      className={"clock " + (a.length > 2 ? "long" : "")}
      role="timer"
      aria-label={a + ":" + b}
    >
      <Plate value={a} />
      <div className="colon">
        <i />
        <i />
      </div>
      <Plate value={b} />
    </div>
  );
}
export default function Focus() {
  const { d, selected, minutes, mode } = useApp(),
    t = d.timer;
  const [custom, edit] = useState(false);
  const a = d.activities.find((a) => a.id === selected),
    c = d.categories.find((x) => x.id === a?.category);
  const presets = [25, 30, 45, 50, 60];
  return (
    <section className="focus">
      <div className="modes">
        {(["Regressivo", "Crescente"] as const).map((m, i) => (
          <button
            key={m}
            disabled={!!t}
            aria-pressed={mode === m}
            onClick={() => set({ mode: m })}
          >
            {i ? <Timer /> : <Hourglass />}
            {m}
          </button>
        ))}
      </div>
      <Clock />
      <div className="presets">
        {t ? (
          <small>
            {t.pause ? "Em pausa" : "Em foco"} ·{" "}
            {t.limit ? minutes + " min" : "Crescente"}
          </small>
        ) : mode === "Regressivo" ? (
          <>
            {presets.map((n) => (
              <button
                key={n}
                aria-pressed={minutes === n}
                onClick={() => set({ minutes: n })}
              >
                {n} min
              </button>
            ))}
            <button
              title="Duração personalizada"
              aria-pressed={!presets.includes(minutes)}
              onClick={() => edit(true)}
            >
              <Pencil />
              {!presets.includes(minutes) && minutes + " min"}
            </button>
          </>
        ) : (
          <small>Sem limite de tempo</small>
        )}
      </div>
      <div className="association">
        <Crosshair style={{ color: c?.color }} />
        <strong>{t?.title ?? a?.title ?? "Sessão livre"}</strong>
        {!t && (
          <>
            <ChevronDown />
            <select
              aria-label="Atividade"
              value={a?.id ?? ""}
              onChange={(e) => set({ selected: e.target.value || null })}
            >
              <option value="">Sessão livre</option>
              {[...d.activities]
                .sort((a, b) => b.day.localeCompare(a.day))
                .map((a) => (
                  <option value={a.id} key={a.id}>
                    {fmt(a.day)} · {a.title}
                  </option>
                ))}
            </select>
          </>
        )}
      </div>
      {a && (
        <div className="note">
          {c?.name} ·{" "}
          {duration(sum(d.sessions.filter((s) => s.activity === a.id)))} de{" "}
          {duration((a.end - a.start) * 60000)} · {a.status}
        </div>
      )}
      <div className="actions">
        {t && (
          <button title="Reiniciar" onClick={reset}>
            <RotateCcw />
          </button>
        )}
        <button className="primary start" onClick={play}>
          {t && !t.pause ? (
            <Pause fill="currentColor" />
          ) : (
            <Play fill="currentColor" />
          )}
          {!t ? "Iniciar sessão" : t.pause ? "Continuar" : "Pausar"}
        </button>
        {t && (
          <button title="Finalizar" onClick={complete}>
            <Square />
          </button>
        )}
      </div>
      {custom && (
        <Modal title="Duração personalizada" close={() => edit(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              set({
                minutes: Number(new FormData(e.currentTarget).get("min")),
              });
              edit(false);
            }}
          >
            <label>
              Minutos
              <input
                required
                autoFocus
                name="min"
                type="number"
                defaultValue={minutes}
                min="1"
                max="999"
              />
            </label>
            <button className="primary">Aplicar</button>
          </form>
        </Modal>
      )}
    </section>
  );
}
