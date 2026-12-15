import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useApp } from "./store";
import {
  date,
  days,
  fmt,
  monday,
  add,
  byDay,
  sum,
  duration,
  streak,
  stats,
  pad,
  local,
  weekday,
} from "./domain";
import { Stat, Star } from "./ui";
function Heat({
  range,
  values,
}: {
  range: string[];
  values: Record<string, number>;
}) {
  const max = Math.max(1, ...range.map((x) => values[x] || 0));
  return (
    <div className="heat">
      {range.map((day) => (
        <div
          key={day}
          title={fmt(day) + " · " + duration(values[day] || 0)}
          style={{
            background: values[day]
              ? "color-mix(in srgb,var(--red) " +
                (30 + (70 * values[day]) / max) +
                "%,var(--surface))"
              : undefined,
          }}
        >
          {day.slice(-2)}
        </div>
      ))}
    </div>
  );
}
export function Insights() {
  const d = useApp((s) => s.d),
    today = date(),
    week = monday(today),
    month = today.slice(0, 7);
  const [from, start] = useState(week),
    [to, end] = useState(add(week, 6)),
    [cat, choose] = useState("");
  const names = new Map(
    d.sessions.filter((s) => s.category).map((s) => [s.category!, s.label]),
  );
  for (const c of d.categories) names.set(c.id, c.name);
  const all = d.sessions.filter((s) => !cat || (s.category ?? "-") === cat),
    period = all.filter((s) => s.day >= from && s.day <= to);
  const tasks = d.activities.filter(
    (a) =>
      a.day >= from && a.day <= to && (!cat || (a.category ?? "-") === cat),
  );
  const m = stats(period, tasks),
    values = byDay(period),
    length =
      Math.round((local(to).getTime() - local(from).getTime()) / 86400000) + 1;
  const range = days(from, Math.min(366, Math.max(0, length))),
    max = Math.max(1, ...Object.values(values));
  const weeks = Array.from({ length: 6 }, (_, i) =>
    add(monday(to || today), 7 * (i - 5)),
  );
  const weekly = weeks.map((w) =>
    sum(all.filter((s) => s.day >= w && s.day < add(w, 7) && s.day <= to)),
  );
  const dist = [...names, ["-", "Sem categoria"]]
    .map(([id, name]) => ({
      id,
      name,
      n: sum(period.filter((s) => (s.category ?? "-") === id)),
    }))
    .filter((x) => x.n)
    .sort((a, b) => b.n - a.n);
  return (
    <section className="report">
      <div className="line title">
        <h2>Tempo em foco</h2>
        <div className="row">
          <input
            aria-label="De"
            type="date"
            value={from}
            onChange={(e) => e.target.value && start(e.target.value)}
          />
          até
          <input
            aria-label="Até"
            type="date"
            value={to}
            onChange={(e) => e.target.value && end(e.target.value)}
          />
          <select
            value={cat}
            aria-label="Categoria"
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Todas as categorias</option>
            {[...names].map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
            <option value="-">Sem categoria</option>
          </select>
        </div>
      </div>
      {length <= 0 || length > 366 ? (
        <p>Escolha um período de 1 a 366 dias.</p>
      ) : (
        <>
          <div className="stats">
            <Stat label="Foco no período" value={duration(m.total)} />
            <Stat label="Sessões" value={pad(period.length)} />
            <Stat label="Média" value={duration(m.mean)} />
            <Stat
              label="Rotina concluída"
              value={tasks.length ? m.percent + "%" : "—"}
            />
          </div>
          <div className="summary">
            Hoje · {duration(sum(all.filter((s) => s.day === today)))}　 /　
            Semana · {duration(sum(all.filter((s) => monday(s.day) === week)))}
            　 /　 Mês ·{" "}
            {duration(sum(all.filter((s) => s.day.startsWith(month))))}　 /　
            Total · {duration(sum(all))}
          </div>
          {!period.length && (
            <p className="empty">
              Nenhuma sessão neste período. Finalize uma sessão de foco ou
              ajuste os filtros.
            </p>
          )}
          <div className="charts">
            <article>
              <h3>Planejado × realizado</h3>
              {[m.planned, m.total].map((n, i) => (
                <Bar
                  key={i}
                  name={i ? "Foco" : "Planejado"}
                  n={n}
                  max={Math.max(m.planned, m.total, 1)}
                  neutral={!i}
                />
              ))}
            </article>
            <article>
              <h3>Por categoria</h3>
              {dist.length ? (
                dist.map((x) => <Bar key={x.id} {...x} max={m.total} />)
              ) : (
                <p className="note">Sem tempo registrado.</p>
              )}
            </article>
            {period.length > 0 && (
              <>
                <article>
                  <h3>Evolução diária</h3>
                  <svg
                    className="trend"
                    viewBox="0 0 320 100"
                    role="img"
                    aria-label="Minutos diários"
                  >
                    <polyline
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="2"
                      points={range
                        .map((s, i) =>
                          [
                            6 + (i * 308) / Math.max(1, length - 1),
                            94 - (88 * (values[s] || 0)) / max,
                          ].join(","),
                        )
                        .join(" ")}
                    />
                    {range.map((s, i) => (
                      <circle
                        key={s}
                        cx={6 + (i * 308) / Math.max(1, length - 1)}
                        cy={94 - (88 * (values[s] || 0)) / max}
                        r={length > 40 ? 1 : 4}
                        fill="var(--accent)"
                      >
                        <title>
                          {fmt(s)} · {duration(values[s] || 0)}
                        </title>
                      </circle>
                    ))}
                  </svg>
                  <div className="line">
                    <small>{fmt(from)}</small>
                    <small>Pico · {duration(max)}</small>
                    <small>{fmt(to)}</small>
                  </div>
                </article>
                <article>
                  <h3>Últimas seis semanas até {fmt(to)}</h3>
                  {weekly.map((n, i) => (
                    <Bar
                      key={i}
                      name={fmt(weeks[i])}
                      max={Math.max(1, ...weekly)}
                      n={n}
                      neutral={i < 5}
                    />
                  ))}
                </article>
                <article style={{ gridColumn: "1/-1" }}>
                  <h3>Intensidade diária</h3>
                  <Heat range={range} values={values} />
                </article>
              </>
            )}
          </div>
          {period.length > 0 && (
            <details className="history">
              <summary>Histórico de sessões ({period.length})</summary>
              {[...period]
                .sort((a, b) => b.end - a.end)
                .map((s) => (
                  <div className="line" key={s.id}>
                    <div>
                      <b>{s.title}</b>
                      <p className="note">
                        {s.label} · {s.mode}
                      </p>
                    </div>
                    <div>
                      {fmt(s.day)} ·{" "}
                      {new Date(s.start).toLocaleTimeString("pt-BR")} –{" "}
                      {new Date(s.end).toLocaleTimeString("pt-BR")}
                      <p className="note">
                        {duration(s.duration)} em foco · {duration(s.paused)} em
                        pausa
                      </p>
                    </div>
                  </div>
                ))}
            </details>
          )}
        </>
      )}
    </section>
  );
}
function Bar({
  name,
  n,
  max,
  neutral,
}: {
  name: string;
  n: number;
  max: number;
  neutral?: boolean;
}) {
  return (
    <div className="bar">
      <span>{name}</span>
      <div>
        <i
          style={{
            width: (n / max) * 100 + "%",
            background: neutral ? "var(--muted)" : undefined,
          }}
        />
      </div>
      {duration(n)}
    </div>
  );
}
export function Streak() {
  const d = useApp((s) => s.d),
    today = date(),
    [month, go] = useState(today.slice(0, 8) + "01");
  const next = add(month, 31).slice(0, 8) + "01",
    prev = add(month, -1).slice(0, 8) + "01";
  const { list, best, current } = streak(d.sessions, d.settings),
    values = byDay(d.sessions),
    history = new Set(list);
  return (
    <section className="streak">
      <div className="big">
        <div
          style={{ fontSize: current >= 100 ? "min(10vw,180px)" : undefined }}
        >
          {pad(current)}
          <Star />
        </div>
        <h2>Dias de consistência</h2>
        <span>Consistency over intensity.</span>
      </div>
      <div className="calendar">
        <div className="line">
          <button title="Mês anterior" onClick={() => go(prev)}>
            <ChevronLeft />
          </button>
          <h2>{fmt(month, { month: "long", year: "numeric" })}</h2>
          <button title="Próximo mês" onClick={() => go(next)}>
            <ChevronRight />
          </button>
        </div>
        <div className="month">
          {["S", "T", "Q", "Q", "S", "S", "D"].map((s, i) => (
            <small key={i}>{s}</small>
          ))}
          {days(month, 31)
            .filter((day) => day < next)
            .map((day, i) => (
              <div
                key={day}
                style={{ gridColumnStart: i ? undefined : weekday(month) + 1 }}
                className={
                  (history.has(day) ? "hit " : "") +
                  (day === today ? "today" : "")
                }
                title={fmt(day) + " · " + duration(values[day] || 0)}
              >
                {day.slice(-2)}
              </div>
            ))}
        </div>
        <p className="note">
          {list.length
            ? "Dias sublinhados contam para a sequência."
            : "Conclua uma sessão de foco para registrar seu primeiro dia."}
        </p>
      </div>
      <div className="stats">
        <Stat value={pad(best)} label="Maior sequência" />
        <Stat value={pad(list.length)} label="Dias produtivos" />
        <Stat
          value={pad(list.filter((s) => s >= month && s < next).length)}
          label="Neste mês"
        />
      </div>
    </section>
  );
}
