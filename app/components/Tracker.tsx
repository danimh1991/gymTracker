"use client";
import { useEffect, useState } from "react";
import {
  Activity,
  BookOpen,
  ChartNoAxesCombined,
  Dumbbell,
  Ellipsis,
  History as HistoryIcon,
  House,
  LockKeyhole,
  RefreshCw,
  Settings,
} from "lucide-react";
import type { DayKey, PlanExercise } from "../domain/types";
import {
  completedRoutineWorkouts,
  getNextRoutineDay,
} from "../services/training";
import { appPath } from "../lib/base-path";
import { useTraining } from "./useTraining";
import { Coach } from "./Coach";
import { ExternalActivityForm } from "./ExternalActivityForm";
import { Training } from "./Training";
import { More } from "./More";
import { Progress } from "./Progress";
import { History, WorkoutDetail } from "./History";
import { Templates } from "./Templates";
import { Exercises } from "./Exercises";
import { useAppNavigation, useHistoryView, type AppPage } from "./navigation";
const navigation = [
  { id: "home", name: "Entrenador", icon: House },
  { id: "train", name: "Entrenar", icon: Dumbbell },
  { id: "history", name: "Histórico", icon: HistoryIcon },
  { id: "progress", name: "Progreso", icon: ChartNoAxesCombined },
  { id: "exercises", name: "Ejercicios", icon: BookOpen },
  { id: "more", name: "Ajustes", icon: Settings },
] as const;
export default function Tracker({ onLock }: { onLock?: () => void }) {
  const navigationState = useAppNavigation();
  const page = navigationState.snapshot.page;
  const summaryView = useHistoryView<string>("workout-summary", "");
  const summary = summaryView.value;
  const [demo, updateDemo] = useState(false),
    [userId, setUserId] = useState(""),
    [selected, setSelected] = useState<DayKey>("A"),
    [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  useEffect(() => {
    try {
      updateDemo(sessionStorage.getItem("gym-demo") === "1");
      setUserId(localStorage.getItem("gym-user") ?? "");
    } catch {}
  }, []);
  const selectUser = (value: string) => {
    setUserId(value);
    navigationState.finishFlow("home");
    try {
      localStorage.setItem("gym-user", value);
    } catch {}
  };
  const setDemo = (value: boolean) => {
    updateDemo(value);
    try {
      sessionStorage.setItem("gym-demo", value ? "1" : "0");
    } catch {}
  };
  const { data, error, busy, execute, refresh, generateAdaptive } = useTraining(demo, userId),
    active = data?.workouts.find((w) => w.status === "active"),
    last = data ? completedRoutineWorkouts(data)[0] : undefined,
    summaryWorkout = data?.workouts.find((w) => w.id === summary);
  useEffect(() => {
    if (!data?.days.length) return;
    setSelected(
      active?.dayId ??
        getNextRoutineDay(
          last?.dayId,
          data.days.map((day) => day.id),
        ),
    );
  }, [last?.id, active?.id, demo, data?.settings.trainingDays]);
  const navigate = (p: AppPage) => {
    setMobileMoreOpen(false);
    navigationState.navigate(p);
  };
  async function start(
    plan: PlanExercise[],
    templateName: string,
    isFreeDay = false,
    proposalId?: string,
  ) {
    if (active) {
      navigate("train");
      return;
    }
    const result = await execute({
      action: "start",
      dayId: selected,
      templateName,
      exercises: plan,
      isFreeDay,
      sessionType: proposalId ? "adaptive" : isFreeDay ? "manual" : "template",
      proposalId,
    });
    if (result) navigate("train");
  }
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          className="brand"
          href={appPath("/")}
          aria-label="Gym Tracker inicio"
        >
          <span className="brand-mark">
            <Activity size={25} />
          </span>
          <span>
            GYM<span className="brand-light">TRACKER</span>
            <small>CALISTHENICS JOURNAL</small>
          </span>
        </a>
        <p className="nav-label">TU ENTRENAMIENTO</p>
        <nav>
          {navigation.map((n) => (
            <button
              className={page === n.id ? "nav-active" : ""}
              key={n.id}
              onClick={() => navigate(n.id)}
            >
              <n.icon size={21} />
              <span>{n.name}</span>
              {n.id === "train" && active && <span className="active-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="tag">
            TU RUTINA · {data?.days.map((day) => day.id).join(" / ") ?? "…"}
          </span>
          <p>
            Más control.
            <br />
            Más fuerza relativa.
          </p>
          <span className="small muted">Una serie cada vez.</span>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <span className="mobile-brand">
            <Activity size={22} /> GYMTRACKER
          </span>
          <span className="desktop-breadcrumb">
            Mi entrenamiento <span>/</span>{" "}
            {navigation.find((n) => n.id === page)?.name}
          </span>
          <div className="topbar-right">
            <span className={demo ? "demo-label" : "private-label"}>
              {demo
                ? "ESPACIO DEMO"
                : (data?.users.find((user) => user.id === data.activeUserId)
                    ?.name ?? "USUARIO")}
            </span>
            <button
              className="icon-button"
              aria-label="Actualizar datos"
              disabled={busy}
              onClick={() => void refresh()}
            >
              <RefreshCw size={17} />
            </button>
            {onLock && (
              <button
                className="icon-button"
                aria-label="Bloquear aplicación"
                title="Bloquear aplicación"
                onClick={onLock}
              >
                <LockKeyhole size={17} />
              </button>
            )}
          </div>
        </header>
        <main>
          {demo && (
            <div className="demo-banner">
              Modo demo · Tus entrenamientos reales están separados.
              <button
                onClick={() => {
                  setDemo(false);
                  navigationState.finishFlow("home");
                }}
              >
                Volver a mis datos
              </button>
            </div>
          )}
          {error && (
            <div className="error-banner" role="alert">
              {error}
              <button onClick={() => void refresh()}>Reintentar</button>
            </div>
          )}
          {!data ? (
            <div className="empty-state">
              <Activity size={32} />
              <h2>
                {error
                  ? "No se pudo cargar tu entrenamiento"
                  : "Preparando tu entrenamiento…"}
              </h2>
              {error && (
                <button onClick={() => void refresh()}>Reintentar</button>
              )}
            </div>
          ) : summaryWorkout ? (
            <>
              <WorkoutDetail data={data} workout={summaryWorkout} celebrate />
              <button className="primary" onClick={summaryView.close}>
                Ver próximo entrenamiento · Día {selected}
              </button>
            </>
          ) : (
            <>
              {(page === "home" || (page === "train" && !active)) && (
                <>
                  <Coach
                    data={data}
                    execute={execute}
                    busy={busy}
                    generate={generateAdaptive}
                    onContinue={() => navigate("train")}
                    onStart={(plan, proposalId) =>
                      void start(plan, "Sesión adaptativa", false, proposalId)
                    }
                  />
                  {page === "home" && (
                    <ExternalActivityForm busy={busy} execute={execute} />
                  )}
                </>
              )}{" "}
              {page === "train" && active && (
                <Training
                  key={active.id}
                  data={data}
                  workout={active}
                  execute={execute}
                  busy={busy}
                  onFinished={(id) => {
                    navigationState.finishFlow(
                      "home",
                      id ? { "workout-summary": id } : {},
                    );
                  }}
                />
              )}
              {page === "history" && (
                <History data={data} busy={busy} execute={execute} />
              )}{" "}
              {page === "progress" && <Progress data={data} />}
              {page === "templates" && (
                <Templates data={data} busy={busy} execute={execute} />
              )}
              {page === "exercises" && (
                <Exercises data={data} busy={busy} execute={execute} />
              )}
              {page === "more" && (
                <More
                  data={data}
                  demo={demo}
                  onUserSelect={selectUser}
                  busy={busy}
                  execute={execute}
                  setDemo={(value) => {
                    setDemo(value);
                    navigationState.finishFlow("home");
                  }}
                />
              )}
            </>
          )}
        </main>
        <footer className="main-footer">
          GYMTRACKER <span>Construyendo fuerza, sesión a sesión.</span>
        </footer>
      </div>
      {mobileMoreOpen && (
        <div className="mobile-more-backdrop" onClick={() => setMobileMoreOpen(false)}>
          <section className="mobile-more-sheet" aria-label="Más secciones" onClick={(event) => event.stopPropagation()}>
            <div className="mobile-more-handle" />
            <p className="eyebrow">MÁS EN GYMTRACKER</p>
            <div className="mobile-more-grid">
              <button onClick={() => navigate("exercises")}><BookOpen size={21} /><span><strong>Ejercicios</strong><small>Biblioteca y movimientos</small></span></button>
              <button onClick={() => navigate("templates")}><Activity size={21} /><span><strong>Plantillas</strong><small>Rutinas guardadas</small></span></button>
              <button onClick={() => navigate("more")}><Settings size={21} /><span><strong>Ajustes</strong><small>Perfil, peso y datos</small></span></button>
            </div>
          </section>
        </div>
      )}
      <nav className="bottom-nav" aria-label="Navegación principal">
        {navigation.slice(0, 4).map((n) => (
          <button
            key={n.id}
            className={page === n.id ? "nav-active" : ""}
            onClick={() => navigate(n.id)}
          >
            <n.icon size={21} />
            <span>{n.name}</span>
          </button>
        ))}
        <button
          className={mobileMoreOpen || ["exercises", "templates", "more"].includes(page) ? "nav-active" : ""}
          aria-expanded={mobileMoreOpen}
          onClick={() => setMobileMoreOpen((open) => !open)}
        >
          <Ellipsis size={21} />
          <span>Más</span>
        </button>
      </nav>
    </div>
  );
}
