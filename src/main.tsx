import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  PanelLeft,
  Timer,
  CalendarDays,
  ChartNoAxesColumn,
  Flame,
  Settings2,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  CheckCheck,
} from "lucide-react";
import { date, fmt, sum, duration } from "./domain";
import { useApp, set, get, load, check, prefs, play } from "./store";
import { Star } from "./ui";
import Focus, { Clock } from "./Focus";
import Planner from "./Planner";
import { Insights, Streak } from "./Reports";
import Settings from "./Settings";
import { autoSync } from "./sync";
import "./style.css";
import "./pages.css";
import "./reports.css";
const pages = [Focus, Planner, Insights, Streak, Settings],
  names = ["Foco", "Planner", "Insights", "Sequência", "Ajustes"],
  icons = [Timer, CalendarDays, ChartNoAxesColumn, Flame, Settings2];
function App() {
  const { page, d, toast, error } = useApp(),
    p = d.settings,
    Page = pages[page];
  const [today, change] = useState(date()),
    [light, theme] = useState(
      matchMedia("(prefers-color-scheme: light)").matches,
    );
  const pale = p.theme === "Claro" || (p.theme === "Sistema" && light);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: light)"),
      listen = () => theme(media.matches);
    media.addEventListener("change", listen);
    function key(e: KeyboardEvent) {
      if (
        e.repeat ||
        document.querySelector("dialog[open]") ||
        (e.target as Element).closest("input,textarea,select,[contenteditable]")
      )
        return;
      if (e.ctrlKey && /^[1-5]$/.test(e.key)) set({ page: +e.key - 1 });
      else if (e.ctrlKey && e.key.toLowerCase() === "n")
        set({ page: 1, editing: "new" });
      else if (
        e.code === "Space" &&
        get().page === 0 &&
        (!(e.target as Element).closest("button") ||
          !(e.target as Element).matches(":focus-visible") ||
          (e.target as Element).closest(".start"))
      )
        play();
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", key);
    const update = () => {
      change(date());
      check();
    };
    const h = setInterval(update, 30000),
      sync = setInterval(autoSync, 300000);
    window.addEventListener("online", autoSync);
    window.addEventListener("focus", update);
    autoSync();
    return () => {
      clearInterval(h);
      clearInterval(sync);
      window.removeEventListener("keydown", key);
      window.removeEventListener("focus", update);
      window.removeEventListener("online", autoSync);
      media.removeEventListener("change", listen);
    };
  }, []);
  useEffect(() => {
    const t = d.timer;
    if (!t?.limit || t.pause) return;
    const h = setTimeout(
      check,
      Math.max(0, t.start + t.paused + t.limit - Date.now()) + 10,
    );
    return () => clearTimeout(h);
  }, [d.timer]);
  const sessions = d.sessions.filter((s) => s.day === today);
  return (
    <div
      className={
        "app " +
        (pale ? "light " : "") +
        (p.compact ? "compact " : "") +
        (p.reduce ? "reduce" : "")
      }
    >
      <aside>
        <div className="brand">
          <span>osGuridoro</span>
          <Star />
        </div>
        <nav>
          {icons.map((Icon, i) => (
            <button
              key={i}
              title={names[i] + " · Ctrl+" + (i + 1)}
              aria-current={page === i ? "page" : undefined}
              onClick={() => set({ page: i })}
            >
              <Icon />
              <span>{names[i]}</span>
              <small>0{i + 1}</small>
            </button>
          ))}
        </nav>
        <div className="poster">
          <Star />
          <div>
            MAKE TIME
            <br />
            FOR WHAT
            <br />
            MATTERS.
          </div>
        </div>
        <button
          className="collapse"
          title="Alternar barra lateral"
          onClick={() => prefs({ compact: !p.compact })}
        >
          <PanelLeft />
          <span>Recolher</span>
        </button>
      </aside>
      <main>
        <header>
          <div>
            <small>0{page + 1}</small>
            <em>/</em>
            <b>{names[page]}</b>
          </div>
          {page !== 0 && d.timer && (
            <button onClick={() => set({ page: 0 })}>
              <Timer />
              <Clock mini />
            </button>
          )}
          <div>
            <small>
              {fmt(today, { weekday: "long", day: "numeric", month: "long" })}
            </small>
            <button
              title="Alternar tema"
              onClick={() => prefs({ theme: pale ? "Escuro" : "Claro" })}
            >
              {pale ? <Moon /> : <Sun />}
            </button>
          </div>
        </header>
        <Page key={page} />
        {page === 0 && (
          <footer>
            <div>
              <small>Hoje</small>
              <Timer />
              {duration(sum(sessions))} de foco
              <CheckCheck />
              {sessions.length} {sessions.length === 1 ? "sessão" : "sessões"}
            </div>
            <div>
              <span>Stay focused!</span>
              <button
                title={p.sound ? "Desativar som" : "Ativar som"}
                onClick={() => prefs({ sound: !p.sound })}
              >
                {p.sound ? <Volume2 /> : <VolumeX />}
              </button>
            </div>
          </footer>
        )}
      </main>
      {(toast || error) && (
        <div role="status" className="toast">
          {error || toast}
        </div>
      )}
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
load()
  .then(() => root.render(<App />))
  .catch((e) =>
    root.render(
      <p style={{ color: "white" }}>
        Falha ao abrir os dados. O arquivo original foi preservado. {String(e)}
      </p>,
    ),
  );
