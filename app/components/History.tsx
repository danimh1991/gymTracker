"use client";
import { useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Dumbbell,
  Mountain,
  Pencil,
  Save,
  Route,
  Trash2,
  Trophy,
  Upload,
  Waves,
  X,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  ActivityIntensity,
  ExternalActivity,
  Snapshot,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from "../domain/types";
import { SPORTS, sportDefinition, type SportKey } from "../domain/sports";
import {
  completedWorkouts,
  stats,
  loadLabel,
  previousSets,
  evaluatePullupProgression,
  evaluateDipProgression,
  evaluateDoubleProgression,
  estimatedOneRepMax,
} from "../services/training";
import { dateLabel } from "./Home";
import type { Execute } from "./Training";
import { downloadJson, workoutBackup } from "../services/export";
import { closeOnBackdrop, useHistoryView } from "./navigation";

type SessionPerformance = {
  id: string;
  date: string;
  label: string;
  score: number;
  current: boolean;
};

function performanceScore(sets: WorkoutSet[], exercise: WorkoutExercise) {
  if (exercise.metricType === "time") {
    return Math.max(0, ...sets.map((set) => set.durationSeconds ?? 0));
  }
  const strength = sets
    .map(estimatedOneRepMax)
    .filter((value): value is number => value !== null);
  const values = strength.length
    ? strength
    : sets.map((set) => (set.reps ?? 0) + Math.max(0, set.RIR ?? 0));
  return Math.max(0, ...values);
}

function SessionProgress({
  data,
  workout,
  exercises,
}: {
  data: Snapshot;
  workout: Workout;
  exercises: WorkoutExercise[];
}) {
  const cards = exercises.flatMap((exercise) => {
    const sessions: SessionPerformance[] = completedWorkouts(data)
      .filter(
        (candidate) =>
          candidate.startedAt <= workout.startedAt &&
          data.sets.some(
            (set) =>
              set.workoutId === candidate.id &&
              set.exerciseId === exercise.exerciseId &&
              set.completed,
          ),
      )
      .slice(0, 6)
      .reverse()
      .map((candidate) => {
        const sessionSets = data.sets.filter(
          (set) =>
            set.workoutId === candidate.id &&
            set.exerciseId === exercise.exerciseId &&
            set.completed,
        );
        return {
          id: candidate.id,
          date: candidate.startedAt,
          label:
            candidate.id === workout.id
              ? "Hoy"
              : new Date(candidate.startedAt).toLocaleDateString("es-ES", {
                  day: "numeric",
                  month: "short",
                }),
          score: Number(performanceScore(sessionSets, exercise).toFixed(1)),
          current: candidate.id === workout.id,
        };
      });
    const latest = sessions.at(-1);
    if (!latest?.current) return [];
    const previous = sessions.at(-2);
    const priorBest = Math.max(
      0,
      ...sessions.slice(0, -1).map((item) => item.score),
    );
    const change = previous?.score
      ? ((latest.score - previous.score) / previous.score) * 100
      : null;
    const hasStrength =
      exercise.metricType !== "time" &&
      data.sets.some(
        (set) =>
          set.exerciseId === exercise.exerciseId &&
          set.completed &&
          estimatedOneRepMax(set) !== null,
      );
    return [
      {
        exercise,
        sessions,
        latest,
        change,
        isRecord: priorBest > 0 && latest.score > priorBest,
        unit:
          exercise.metricType === "time"
            ? "s"
            : hasStrength
              ? "kg e1RM"
              : "reps",
        metric:
          exercise.metricType === "time"
            ? "Mejor duración"
            : hasStrength
              ? "Fuerza estimada"
              : "Repeticiones potenciales",
      },
    ];
  });

  if (!cards.length) return null;
  const improved = cards.filter((card) => (card.change ?? 0) > 0.05).length;
  const records = cards.filter((card) => card.isRecord).length;

  return (
    <section className="session-progress">
      <div className="session-progress-heading">
        <div>
          <p className="eyebrow">TU PROGRESO HOY</p>
          <h2>
            {records
              ? `${records} nueva${records > 1 ? "s" : ""} mejor${records > 1 ? "es" : ""} marca${records > 1 ? "s" : ""}`
              : improved
                ? `Mejoras en ${improved} ejercicio${improved > 1 ? "s" : ""}`
                : "La sesión, en perspectiva"}
          </h2>
          <p>
            El punto verde es el resultado de esta sesión frente a tus últimas
            referencias.
          </p>
        </div>
        <span className="session-progress-icon">
          <Activity size={20} />
        </span>
      </div>
      <div className="session-progress-grid">
        {cards.map(
          ({ exercise, sessions, latest, change, isRecord, unit, metric }) => {
            const TrendIcon =
              change !== null && change > 0.05
                ? ArrowUpRight
                : change !== null && change < -0.05
                  ? ArrowDownRight
                  : Activity;
            return (
              <article className="session-progress-card" key={exercise.id}>
                <div className="session-progress-card-heading">
                  <div>
                    <h3>{exercise.name}</h3>
                    <span>{metric}</span>
                  </div>
                  {isRecord && (
                    <strong className="record-chip">
                      <Trophy size={13} /> Mejor marca
                    </strong>
                  )}
                </div>
                <div className="session-progress-value">
                  <strong>
                    {latest.score.toLocaleString("es-ES")} <small>{unit}</small>
                  </strong>
                  <span
                    className={
                      change !== null && change > 0
                        ? "positive"
                        : change !== null && change < 0
                          ? "negative"
                          : ""
                    }
                  >
                    <TrendIcon size={16} />
                    {change === null
                      ? "Primera referencia"
                      : `${change > 0 ? "+" : ""}${change.toFixed(1)}% vs. anterior`}
                  </span>
                </div>
                <ResponsiveContainer width="100%" height={145}>
                  <LineChart
                    data={sessions}
                    margin={{ top: 12, right: 12, left: -24, bottom: 0 }}
                  >
                    <CartesianGrid
                      stroke="#e7eae3"
                      strokeDasharray="4 4"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#73796f", fontSize: 10 }}
                      dy={7}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#73796f", fontSize: 9 }}
                      domain={["dataMin - 1", "dataMax + 1"]}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        const point = payload?.[0]?.payload as
                          | SessionPerformance
                          | undefined;
                        if (!active || !point) return null;
                        return (
                          <div className="progress-tooltip">
                            <span>
                              {new Date(point.date).toLocaleDateString(
                                "es-ES",
                                { day: "numeric", month: "long" },
                              )}
                            </span>
                            <strong>
                              {point.score.toLocaleString("es-ES")} {unit}
                            </strong>
                          </div>
                        );
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="score"
                      stroke="#252c22"
                      strokeWidth={2.5}
                      dot={(props) => {
                        const point = props.payload as SessionPerformance;
                        return (
                          <circle
                            key={`${point.id}-dot`}
                            cx={props.cx}
                            cy={props.cy}
                            r={point.current ? 5 : 3}
                            fill={point.current ? "#c5f36c" : "#fff"}
                            stroke="#252c22"
                            strokeWidth={2}
                          />
                        );
                      }}
                      activeDot={{
                        r: 6,
                        fill: "#c5f36c",
                        stroke: "#252c22",
                        strokeWidth: 2,
                      }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </article>
            );
          },
        )}
      </div>
    </section>
  );
}

export function WorkoutDetail({
  data,
  workout,
  celebrate = false,
}: {
  data: Snapshot;
  workout: Workout;
  celebrate?: boolean;
}) {
  const rows = data.workoutExercises.filter((e) => e.workoutId === workout.id),
    sets = data.sets.filter((s) => s.workoutId === workout.id),
    summary = stats(sets),
    duration = Math.max(
      0,
      Math.round(
        (Date.parse(workout.finishedAt ?? workout.startedAt) -
          Date.parse(workout.startedAt)) /
          60000,
      ),
    );
  return (
    <div className="workout-detail">
      {celebrate && (
        <div className="completion-title">
          <span>
            <Check size={30} />
          </span>
          <p className="eyebrow">ENTRENAMIENTO COMPLETADO</p>
          <h1>Un paso más.</h1>
          <p>
            {workout.sessionType === "adaptive"
              ? "Sesión adaptativa"
              : workout.isFreeDay
                ? workout.templateName
                : `Día ${workout.dayId}`}{" "}
            · {dateLabel(workout.startedAt)}
          </p>
        </div>
      )}
      <div className="stats-grid">
        <div>
          <strong>
            {duration}
            <small> min</small>
          </strong>
          <span>Duración</span>
        </div>
        <div>
          <strong>{summary.sets}</strong>
          <span>Series guardadas</span>
        </div>
        <div>
          <strong>{summary.reps}</strong>
          <span>Repeticiones</span>
        </div>
        <div>
          <strong>
            {summary.failure}
            <small>%</small>
          </strong>
          <span>Series al fallo</span>
        </div>
      </div>
      <p className="muted small">
        {
          rows.filter(
            (e) =>
              sets.filter((s) => s.workoutExerciseId === e.id).length ===
              e.sets,
          ).length
        }
        /{rows.length} ejercicios completos.{" "}
        {summary.unknownRIR > 0
          ? `${summary.unknownRIR} series sin RIR registrado; el porcentaje usa todas las series.`
          : ""}
      </p>
      {celebrate && (
        <SessionProgress data={data} workout={workout} exercises={rows} />
      )}
      {celebrate && (
        <h2 className="session-detail-title">Detalle de la sesión</h2>
      )}
      {rows.map((e) => {
        const current = sets.filter((s) => s.workoutExerciseId === e.id),
          prev = previousSets(data, e.exerciseId, workout.startedAt),
          delta = stats(current).reps - stats(prev).reps,
          recommendation =
            e.exerciseId === "pullup"
              ? evaluatePullupProgression(current, e.repMax)
              : e.exerciseId === "dip"
                ? evaluateDipProgression(current)
                : evaluateDoubleProgression(
                      current,
                      e,
                      e.metricType === "time" ? "durationSeconds" : "reps",
                    )
                  ? "Objetivo completado. Considera aumentar la dificultad o el peso en la próxima sesión."
                  : null;
        return (
          <section className="history-exercise" key={e.id}>
            <div className="section-title">
              <h3>{e.name}</h3>
              {prev.length > 0 &&
                current.length > 0 &&
                e.metricType === "reps" && (
                  <span className={delta > 0 ? "improvement" : "small muted"}>
                    {delta > 0 ? "+" : ""}
                    {delta} reps vs. última sesión
                  </span>
                )}
            </div>
            <p className="muted small">
              {e.variant ? `${e.variant} · ` : ""}Anterior:{" "}
              {prev.length
                ? prev.map((s) => s.reps ?? `${s.durationSeconds}s`).join(" / ")
                : "Sin referencia"}
            </p>
            {current.length ? (
              <div className="history-sets">
                {current.map((s) => (
                  <div key={s.id}>
                    <span>Serie {s.setNumber}</span>
                    <strong>{s.reps ?? `${s.durationSeconds} s`}</strong>
                    <span>{loadLabel(s, !!e.bodyweightExercise)}</span>
                    <span className={s.RIR === 0 ? "failure-text" : ""}>
                      {s.RIR === 0 ? "RIR 0 · Fallo" : `RIR ${s.RIR ?? "—"}`}
                    </span>
                    {s.notes && <p>{s.notes}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">
                Sin series registradas{e.optional ? " · opcional" : ""}.
              </p>
            )}
            {recommendation && (
              <p className="progression-note">
                <Trophy size={18} />
                {recommendation}
              </p>
            )}
          </section>
        );
      })}
      {workout.notes && <p className="notice">{workout.notes}</p>}
    </div>
  );
}
const localDateKey = (iso: string) => new Date(iso).toLocaleDateString("sv-SE");

const monthLabel = (date: Date) => {
  const label = date.toLocaleDateString("es-ES", {
    month: "long",
    year: "numeric",
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
};

const intensityLabel = {
  easy: "Suave",
  moderate: "Moderada",
  hard: "Intensa",
} as const;

const sportGroups = [...new Set(SPORTS.map((sport) => sport.group))];

export function History({
  data,
  busy,
  execute,
}: {
  data: Snapshot;
  busy: boolean;
  execute: Execute;
}) {
  const completed = completedWorkouts(data);
  const activityDates = [
    ...completed.map((workout) => localDateKey(workout.startedAt)),
    ...data.externalActivities.map((activity) => activity.date),
  ].sort((a, b) => b.localeCompare(a));
  const initialDate =
    activityDates[0] ?? new Date().toLocaleDateString("sv-SE");
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [month, setMonth] = useState(initialDate.slice(0, 7));
  const detailView = useHistoryView<string>("history-workout-detail", "");
  const editView = useHistoryView<string>("history-workout-edit", "");
  const deleteView = useHistoryView<string>("history-workout-delete", "");
  const activityDeleteView = useHistoryView<string>(
    "history-activity-delete",
    "",
  );
  const activityEditView = useHistoryView<string>(
    "history-activity-edit",
    "",
  );
  const open = detailView.value;
  const editingWorkout = editView.value;
  const [workoutDate, setWorkoutDate] = useState("");
  const [activitySport, setActivitySport] = useState<SportKey>("padel");
  const [activityDate, setActivityDate] = useState("");
  const [activityDuration, setActivityDuration] = useState("");
  const [activityDistance, setActivityDistance] = useState("");
  const [activityLaps, setActivityLaps] = useState("");
  const [activityElevation, setActivityElevation] = useState("");
  const [activityIntensity, setActivityIntensity] =
    useState<ActivityIntensity>("moderate");
  const [activityNotes, setActivityNotes] = useState("");
  const pendingDelete =
    completed.find((workout) => workout.id === deleteView.value) ?? null;
  const pendingActivityDelete =
    data.externalActivities.find(
      (activity) => activity.id === activityDeleteView.value,
    ) ?? null;
  const editingActivity =
    data.externalActivities.find(
      (activity) => activity.id === activityEditView.value,
    ) ?? null;
  const [year, monthNumber] = month.split("-").map(Number);
  const firstDay = new Date(year, monthNumber - 1, 1);
  const calendarOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const monthCells = [
    ...Array.from({ length: calendarOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  const selectedWorkouts = completed.filter(
    (workout) => localDateKey(workout.startedAt) === selectedDate,
  );
  const selectedActivities = data.externalActivities.filter(
    (activity) => activity.date === selectedDate,
  );
  const editingSportDefinition = sportDefinition(activitySport);
  const editNeedsDistance =
    "distance" in editingSportDefinition && editingSportDefinition.distance;
  const editNeedsLaps =
    "laps" in editingSportDefinition && editingSportDefinition.laps;
  const editSupportsElevation =
    "elevation" in editingSportDefinition && editingSportDefinition.elevation;
  const moveMonth = (delta: number) => {
    const next = new Date(year, monthNumber - 1 + delta, 1);
    setMonth(
      `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`,
    );
  };
  const openActivityEditor = (activity: ExternalActivity) => {
    setActivitySport(activity.sport);
    setActivityDate(activity.date);
    setActivityDuration(String(activity.durationMinutes));
    setActivityDistance(activity.distanceKm?.toString() ?? "");
    setActivityLaps(activity.laps?.toString() ?? "");
    setActivityElevation(activity.elevationGainM?.toString() ?? "");
    setActivityIntensity(activity.intensity);
    setActivityNotes(activity.notes);
    activityEditView.open(activity.id);
  };
  const importWorkouts = async (file: File | undefined) => {
    if (!file) return;
    try {
      const value = JSON.parse(await file.text());
      const workouts = Array.isArray(value) ? value : value.workouts;
      if (!Array.isArray(workouts))
        throw new Error("El JSON no contiene una lista válida de sesiones.");
      await execute({ action: "importWorkouts", workouts });
    } catch (error) {
      alert(
        error instanceof Error ? error.message : "No se pudo leer el archivo.",
      );
    }
  };
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">CADA SESIÓN CUENTA</p>
          <h1>Tu histórico.</h1>
          <p className="muted">Gimnasio y deporte, día a día.</p>
        </div>
        <CalendarDays size={30} />
      </div>
      <div className="history-transfer-actions">
        <button
          type="button"
          className="secondary"
          disabled={!completed.length}
          onClick={() =>
            downloadJson("gym-tracker-sesiones.json", workoutBackup(data))
          }
        >
          <Download size={17} /> Exportar sesiones
        </button>
        <label className="secondary file-button">
          <Upload size={17} /> Importar sesiones
          <input
            type="file"
            accept="application/json,.json"
            onChange={(event) => {
              void importWorkouts(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        <span className="small muted">
          Las sesiones ya existentes se omiten automáticamente.
        </span>
      </div>
      <section className="activity-calendar">
        <div className="calendar-toolbar">
          <button
            className="icon-button"
            aria-label="Mes anterior"
            onClick={() => moveMonth(-1)}
          >
            <ChevronLeft size={19} />
          </button>
          <h2>{monthLabel(firstDay)}</h2>
          <button
            className="icon-button"
            aria-label="Mes siguiente"
            onClick={() => moveMonth(1)}
          >
            <ChevronRight size={19} />
          </button>
        </div>
        <div className="calendar-weekdays">
          {["L", "M", "X", "J", "V", "S", "D"].map((weekday) => (
            <span key={weekday}>{weekday}</span>
          ))}
        </div>
        <div className="calendar-grid">
          {monthCells.map((dayNumber, index) => {
            if (dayNumber === null)
              return <span className="calendar-empty" key={`empty-${index}`} />;
            const key = `${month}-${String(dayNumber).padStart(2, "0")}`;
            const hasWorkout = completed.some(
              (workout) => localDateKey(workout.startedAt) === key,
            );
            const hasSport = data.externalActivities.some(
              (activity) => activity.date === key,
            );
            return (
              <button
                key={key}
                className={
                  selectedDate === key
                    ? "calendar-day selected"
                    : "calendar-day"
                }
                aria-label={`${dayNumber}${hasWorkout ? ", entrenamiento" : ""}${hasSport ? ", deporte" : ""}`}
                onClick={() => {
                  setSelectedDate(key);
                  if (open) detailView.open("");
                }}
              >
                <span>{dayNumber}</span>
                <span className="calendar-markers">
                  {hasWorkout && <i className="workout-marker" />}
                  {hasSport && <i className="sport-marker" />}
                </span>
              </button>
            );
          })}
        </div>
        <div className="calendar-legend">
          <span>
            <i className="workout-marker" /> Gimnasio
          </span>
          <span>
            <i className="sport-marker" /> Otro deporte
          </span>
        </div>
      </section>

      <div className="history-day-heading">
        <div>
          <p className="eyebrow">ACTIVIDAD DEL DÍA</p>
          <h2>{dateLabel(`${selectedDate}T12:00:00`)}</h2>
        </div>
        <span className="tag">
          {selectedWorkouts.length + selectedActivities.length}{" "}
          {selectedWorkouts.length + selectedActivities.length === 1
            ? "actividad"
            : "actividades"}
        </span>
      </div>

      {selectedActivities.map((activity) => {
        const sport = sportDefinition(activity.sport);
        return (
          <article
            className="history-summary-card sport-history-card"
            key={activity.id}
          >
            <span className="sport-emoji" aria-hidden="true">
              {sport.emoji}
            </span>
            <div className="history-summary-main external-history-main">
              <div className="section-title">
                <div>
                  <span className="tag sport-tag">DEPORTE</span>
                  <h2>{sport.name}</h2>
                </div>
                <div className="history-icon-actions">
                  <button
                    className="history-icon-action"
                    aria-label={`Editar ${sport.name}`}
                    title="Editar actividad"
                    disabled={busy}
                    onClick={() => openActivityEditor(activity)}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    className="history-icon-action danger"
                    aria-label={`Eliminar ${sport.name}`}
                    title="Eliminar actividad"
                    disabled={busy}
                    onClick={() => activityDeleteView.open(activity.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <div className="external-metrics">
                <span>
                  <Clock3 size={16} />
                  <strong>{activity.durationMinutes}</strong> min
                </span>
                {activity.distanceKm !== null && (
                  <span>
                    <Route size={16} />
                    <strong>{activity.distanceKm}</strong> km
                  </span>
                )}
                {activity.laps !== null && (
                  <span>
                    <Waves size={16} />
                    <strong>{activity.laps}</strong> largos
                  </span>
                )}
                {activity.elevationGainM !== null && (
                  <span>
                    <Mountain size={16} />
                    <strong>{activity.elevationGainM}</strong> m+
                  </span>
                )}
                <span className={`intensity ${activity.intensity}`}>
                  {intensityLabel[activity.intensity]}
                </span>
              </div>
              {activity.notes && (
                <p className="muted small">{activity.notes}</p>
              )}
            </div>
          </article>
        );
      })}

      {selectedWorkouts.map((w) => {
        const s = stats(data.sets.filter((s) => s.workoutId === w.id));
        return (
          <section className="history-card gym-history-card" key={w.id}>
            <div className="history-summary-row">
              <span className="day-badge">
                <Dumbbell size={17} />
                {w.sessionType === "adaptive" ? "IA" : w.isFreeDay ? "LIBRE" : w.dayId}
              </span>
              <div className="history-summary-main">
                <div className="section-title">
                  <div>
                    <span className="tag workout-tag">GIMNASIO</span>
                    <h2>{dateLabel(w.startedAt)}</h2>
                    <p className="muted small">
                      {w.sessionType === "adaptive"
                        ? "Entrenamiento adaptativo"
                        : w.isFreeDay
                          ? w.templateName
                          : data.days.find((d) => d.id === w.dayId)?.title}
                    </p>
                  </div>
                  <div className="history-icon-actions">
                    <button
                      type="button"
                      className="history-icon-action"
                      aria-label="Cambiar fecha"
                      title="Cambiar fecha"
                      onClick={() => {
                        setWorkoutDate(localDateKey(w.startedAt));
                        editView.open(w.id);
                      }}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      className="history-icon-action danger"
                      aria-label="Eliminar sesión"
                      title="Eliminar sesión"
                      disabled={busy}
                      onClick={() => deleteView.open(w.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                {editingWorkout === w.id && (
                  <div className="history-inline-editor">
                    <label>
                      Fecha
                      <input
                        type="date"
                        max={new Date().toLocaleDateString("sv-SE")}
                        value={workoutDate}
                        onChange={(event) => setWorkoutDate(event.target.value)}
                      />
                    </label>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Guardar fecha"
                      title="Guardar fecha"
                      disabled={busy || !workoutDate}
                      onClick={async () => {
                        const result = await execute({
                          action: "updateWorkoutDate",
                          workoutId: w.id,
                          date: workoutDate,
                        });
                        if (result) {
                          setSelectedDate(workoutDate);
                          setMonth(workoutDate.slice(0, 7));
                          editView.close();
                        }
                      }}
                    >
                      <Save size={17} />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Cancelar edición de fecha"
                      onClick={editView.close}
                    >
                      <X size={17} />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  className="workout-history-toggle"
                  onClick={() =>
                    open === w.id ? detailView.close() : detailView.open(w.id)
                  }
                >
                  <span className="external-metrics">
                    <span><strong>{s.sets}</strong> series</span>
                    <span><strong>{s.reps}</strong> reps</span>
                  </span>
                  <span className="tag">
                    {open === w.id ? "Cerrar" : "Ver sesión"}
                  </span>
                </button>
              </div>
            </div>
            {open === w.id && <WorkoutDetail data={data} workout={w} />}
          </section>
        );
      })}

      {!selectedWorkouts.length && !selectedActivities.length && (
        <div className="empty-state">
          <CalendarDays size={36} />
          <h2>No hay actividad este día</h2>
          <p>
            Selecciona otro día del calendario o registra un deporte desde
            Inicio.
          </p>
        </div>
      )}
      {editingActivity && (
        <div
          className="modal-backdrop"
          onClick={(event) => closeOnBackdrop(event, activityEditView.close)}
        >
          <section
            className="modal activity-edit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="activity-edit-title"
          >
            <div className="modal-heading-row">
              <div>
                <p className="eyebrow">EDITAR DEPORTE</p>
                <h2 id="activity-edit-title">Actualiza la actividad</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label="Cerrar edición"
                onClick={activityEditView.close}
              >
                <X size={18} />
              </button>
            </div>
            <form
              className="external-activity-form history-activity-form"
              onSubmit={async (event) => {
                event.preventDefault();
                const result = await execute({
                  action: "updateExternalActivity",
                  activityId: editingActivity.id,
                  activity: {
                    sport: activitySport,
                    date: activityDate,
                    durationMinutes: Number(activityDuration),
                    distanceKm: editNeedsDistance
                      ? Number(activityDistance)
                      : null,
                    laps: editNeedsLaps ? Number(activityLaps) : null,
                    elevationGainM:
                      editSupportsElevation && activityElevation
                        ? Number(activityElevation)
                        : null,
                    intensity: activityIntensity,
                    notes: activityNotes,
                  },
                });
                if (result) {
                  setSelectedDate(activityDate);
                  setMonth(activityDate.slice(0, 7));
                  activityEditView.close();
                }
              }}
            >
              <label className="field sport-field">
                Deporte
                <select
                  value={activitySport}
                  onChange={(event) => {
                    setActivitySport(event.target.value as SportKey);
                    setActivityDistance("");
                    setActivityLaps("");
                    setActivityElevation("");
                  }}
                >
                  {sportGroups.map((group) => (
                    <optgroup key={group} label={group}>
                      {SPORTS.filter((item) => item.group === group).map(
                        (item) => (
                          <option key={item.id} value={item.id}>
                            {item.emoji} {item.name}
                          </option>
                        ),
                      )}
                    </optgroup>
                  ))}
                </select>
              </label>
              <label className="field">
                Fecha
                <input
                  required
                  type="date"
                  max={new Date().toLocaleDateString("sv-SE")}
                  value={activityDate}
                  onChange={(event) => setActivityDate(event.target.value)}
                />
              </label>
              <label className="field">
                Tiempo (min)
                <input
                  required
                  type="number"
                  min="1"
                  max="1440"
                  value={activityDuration}
                  onChange={(event) => setActivityDuration(event.target.value)}
                />
              </label>
              {editNeedsDistance && (
                <label className="field">
                  Distancia (km)
                  <input
                    required
                    type="number"
                    min="0.01"
                    max="1000"
                    step="0.01"
                    value={activityDistance}
                    onChange={(event) => setActivityDistance(event.target.value)}
                  />
                </label>
              )}
              {editNeedsLaps && (
                <label className="field">
                  Número de largos
                  <input
                    required
                    type="number"
                    min="1"
                    max="10000"
                    value={activityLaps}
                    onChange={(event) => setActivityLaps(event.target.value)}
                  />
                </label>
              )}
              {editSupportsElevation && (
                <label className="field">
                  Desnivel positivo (m)
                  <input
                    type="number"
                    min="0"
                    max="20000"
                    value={activityElevation}
                    onChange={(event) => setActivityElevation(event.target.value)}
                  />
                </label>
              )}
              <label className="field">
                Intensidad
                <select
                  value={activityIntensity}
                  onChange={(event) =>
                    setActivityIntensity(event.target.value as ActivityIntensity)
                  }
                >
                  <option value="easy">Suave</option>
                  <option value="moderate">Moderada</option>
                  <option value="hard">Intensa</option>
                </select>
              </label>
              <label className="field activity-notes">
                Notas
                <input
                  maxLength={2000}
                  placeholder="Opcional"
                  value={activityNotes}
                  onChange={(event) => setActivityNotes(event.target.value)}
                />
              </label>
              <div className="button-row activity-edit-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={activityEditView.close}
                >
                  Cancelar
                </button>
                <button className="primary" disabled={busy}>
                  <Save size={16} /> {busy ? "Guardando…" : "Guardar cambios"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {pendingActivityDelete && (
        <div
          className="modal-backdrop"
          onClick={(event) => closeOnBackdrop(event, activityDeleteView.close)}
        >
          <section className="modal" role="dialog" aria-modal="true">
            <h2>¿Eliminar esta actividad?</h2>
            <p>
              Se eliminará el registro de{" "}
              {sportDefinition(pendingActivityDelete.sport).name.toLowerCase()}.
              Esta acción no se puede deshacer.
            </p>
            <div className="button-row">
              <button
                type="button"
                className="secondary"
                onClick={activityDeleteView.close}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="danger-button"
                disabled={busy}
                onClick={async () => {
                  const result = await execute({
                    action: "deleteExternalActivity",
                    activityId: pendingActivityDelete.id,
                  });
                  if (result) activityDeleteView.close();
                }}
              >
                <Trash2 size={16} /> Eliminar actividad
              </button>
            </div>
          </section>
        </div>
      )}
      {pendingDelete && (
        <div
          className="modal-backdrop"
          onClick={(event) => closeOnBackdrop(event, deleteView.close)}
        >
          <section className="modal" role="dialog" aria-modal="true">
            <h2>¿Eliminar esta sesión?</h2>
            <p>
              Se eliminarán el entrenamiento y todas sus series. Esta acción no
              se puede deshacer.
            </p>
            <div className="button-row">
              <button
                type="button"
                className="secondary"
                onClick={deleteView.close}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="danger-button"
                disabled={busy}
                onClick={async () => {
                  const result = await execute({
                    action: "deleteWorkout",
                    workoutId: pendingDelete.id,
                  });
                  if (result) {
                    deleteView.close();
                  }
                }}
              >
                <Trash2 size={16} /> Eliminar definitivamente
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
