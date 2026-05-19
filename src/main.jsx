import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek
} from "date-fns";
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  GripVertical,
  Link as LinkIcon,
  ListPlus,
  Plus,
  Target,
  Trash2
} from "lucide-react";
import { supabase } from "./lib/supabase";
import "./styles.css";

const API_URL = import.meta.env.VITE_API_URL || "/api";
const STORAGE_KEY = "learn-plan-dashboard";
const AB_620_PATH_TITLES = [
  "Design agent conversations and responses using topics in Microsoft Copilot Studio",
  "Design and build multi-agent solutions in Microsoft Copilot Studio",
  "Integrate agents with enterprise systems in Microsoft Copilot Studio"
];

const seed = {
  courses: [],
  tasks: [],
  settings: {
    startDate: format(new Date(), "yyyy-MM-dd"),
    dailyEffortHours: 3,
    gracePercent: 10,
    exceptions: []
  }
};

function App() {
  const [state, setState] = usePersistentState();
  const [url, setUrl] = useState("https://learn.microsoft.com/en-us/training/courses/ab-620t00");
  const [activeDate, setActiveDate] = useState(new Date());
  const [view, setView] = useState("month");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [resourceDraft, setResourceDraft] = useState({});

  const analytics = useMemo(() => getAnalytics(state.tasks), [state.tasks]);
  const visibleDays = useMemo(() => getVisibleDays(activeDate, view), [activeDate, view]);
  const groupedTasks = useMemo(() => groupByDate(state.tasks), [state.tasks]);
  const dailyCapacityMinutes = getDailyCapacityMinutes(state.settings);

  useEffect(() => {
    const staleCourses = state.courses.filter(needsAb620Refresh);
    if (!staleCourses.length) return undefined;

    let cancelled = false;

    async function refreshAb620Courses() {
      setMessage("Refreshing AB-620T00 learning paths...");
      try {
        const refreshedCourses = await Promise.all(staleCourses.map((course) => scrapeCourse(course.url)));
        if (cancelled) return;
        setState((current) => ({
          ...current,
          courses: current.courses.map((course) => {
            const refreshed = refreshedCourses.find((candidate) => sameCourseUrl(candidate.url, course.url));
            return refreshed ? mergeRefreshedCourse(course, refreshed) : course;
          })
        }));
        setMessage("Updated AB-620T00 learning paths.");
      } catch (error) {
        if (!cancelled) setMessage(error.message || "Unable to refresh AB-620T00 learning paths.");
      }
    }

    refreshAb620Courses();
    return () => {
      cancelled = true;
    };
  }, [state.courses, setState]);

  async function importCourse() {
    setLoading(true);
    setMessage("Importing course structure...");
    try {
      const course = await scrapeCourse(url);
      setState((current) => ({ ...current, courses: [...current.courses, course] }));
      setMessage(`Imported ${course.title}`);
    } catch (error) {
      setMessage(error.message || "Import failed.");
    } finally {
      setLoading(false);
    }
  }

  async function generatePlan() {
    setLoading(true);
    setMessage("Building calendar plan...");
    try {
      const response = await fetch(`${API_URL}/plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courses: state.courses, settings: state.settings })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setState((current) => ({ ...current, tasks: data.plan }));
      setMessage(`Planned ${data.plan.length} cards.`);
    } catch (error) {
      setMessage(error.message || "Plan generation failed.");
    } finally {
      setLoading(false);
    }
  }

  function removeCourse(courseId) {
    setState((current) => ({
      ...current,
      courses: current.courses.filter((course) => course.id !== courseId),
      tasks: current.tasks.filter((task) => task.courseId !== courseId)
    }));
  }

  function updateSettings(key, value) {
    setState((current) => ({
      ...current,
      settings: { ...current.settings, [key]: value }
    }));
  }

  function addException() {
    setState((current) => {
      const exceptions = normalizeExceptions(current.settings.exceptions);
      const existingDates = new Set(exceptions.map((exception) => exception.date));
      let nextDate = current.settings.startDate;
      while (existingDates.has(nextDate)) {
        nextDate = format(addDays(parseISO(nextDate), 1), "yyyy-MM-dd");
      }
      return {
        ...current,
        settings: {
          ...current.settings,
          exceptions: [...exceptions, { date: nextDate }]
        }
      };
    });
  }

  function updateException(index, value) {
    setState((current) => ({
      ...current,
      settings: {
        ...current.settings,
        exceptions: normalizeExceptions(current.settings.exceptions).map((exception, itemIndex) =>
          itemIndex === index ? { date: value } : exception
        )
      }
    }));
  }

  function removeException(index) {
    setState((current) => ({
      ...current,
      settings: {
        ...current.settings,
        exceptions: normalizeExceptions(current.settings.exceptions).filter((_, itemIndex) => itemIndex !== index)
      }
    }));
  }

  function moveTask(taskId, date) {
    setState((current) => ({
      ...current,
      tasks: current.tasks.map((task) =>
        task.id === taskId
          ? {
              ...task,
              scheduledDate: format(date, "yyyy-MM-dd"),
              moveCount: task.scheduledDate === format(date, "yyyy-MM-dd") ? task.moveCount : task.moveCount + 1
            }
          : task
      )
    }));
  }

  function updateTask(taskId, patch) {
    setState((current) => ({
      ...current,
      tasks: current.tasks.map((task) => (task.id === taskId ? { ...task, ...patch } : task))
    }));
  }

  function addResource(targetType, targetId) {
    const draftKey = `${targetType}:${targetId}`;
    const draft = resourceDraft[draftKey];
    if (!draft?.trim()) return;
    const resource = { id: crypto.randomUUID(), value: draft.trim(), type: /^https?:\/\//i.test(draft) ? "link" : "text" };

    if (targetType === "task") {
      updateTask(targetId, {
        resources: [...(state.tasks.find((task) => task.id === targetId)?.resources || []), resource]
      });
    }
    setResourceDraft((current) => ({ ...current, [draftKey]: "" }));
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <CalendarDays />
          <div>
            <strong>Learn Planner</strong>
            <span>Microsoft Learn study ops</span>
          </div>
        </div>

        <section className="panel">
          <h2>Add Course</h2>
          <div className="stack">
            <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="Learning course URL" />
            <button className="primary" onClick={importCourse} disabled={loading}>
              <ListPlus size={16} /> Import
            </button>
          </div>
          {message && <p className="notice">{message}</p>}
        </section>

        <section className="panel">
          <h2>Planning</h2>
          <label>
            Start date
            <input type="date" value={state.settings.startDate} onChange={(event) => updateSettings("startDate", event.target.value)} />
          </label>
          <label>
            Daily effort (hours)
            <input
              type="number"
              min="0.25"
              step="0.25"
              value={state.settings.dailyEffortHours}
              onChange={(event) => updateSettings("dailyEffortHours", Number(event.target.value))}
            />
          </label>
          <label>
            Grace %
            <input
              type="number"
              min="0"
              max="95"
              value={state.settings.gracePercent}
              onChange={(event) => updateSettings("gracePercent", Number(event.target.value))}
            />
          </label>
          <p className="hint">Usable daily capacity: {formatDuration(dailyCapacityMinutes)}</p>
          <button onClick={generatePlan} disabled={!state.courses.length || loading}>
            <Target size={16} /> Generate Plan
          </button>
        </section>

        <section className="panel">
          <div className="section-row">
            <h2>Exceptions</h2>
            <button className="icon" onClick={addException} title="Add exception">
              <Plus size={16} />
            </button>
          </div>
          <div className="exception-list">
            {normalizeExceptions(state.settings.exceptions).map((exception, index) => (
              <div className="exception" key={`${exception.date}:${index}`}>
                <input type="date" value={exception.date} onChange={(event) => updateException(index, event.target.value)} />
                <button className="icon danger" onClick={() => removeException(index)} title="Remove exception">
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </section>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <h1>Study Dashboard</h1>
            <p>{state.courses.length} courses · {state.tasks.length} cards planned</p>
          </div>
          <div className="view-tools">
            {["day", "week", "month", "year"].map((item) => (
              <button key={item} className={view === item ? "selected" : ""} onClick={() => setView(item)}>
                {item}
              </button>
            ))}
          </div>
        </header>

        <section className="metrics">
          <Metric icon={<CheckCircle2 />} label="Progress" value={`${analytics.progress}%`} detail={`${analytics.done}/${analytics.total} complete`} />
          <Metric icon={<Clock />} label="Planned / Actual" value={`${analytics.plannedHours} / ${analytics.actualHours}`} detail="hours logged" />
          <Metric icon={<Activity />} label="Velocity" value={`${analytics.velocity}/wk`} detail="completed cards" />
          <Metric icon={<Target />} label="Performance" value={analytics.performance} detail="actual vs estimated" />
        </section>

        <section className="courses">
          {state.courses.map((course) => (
            <CourseCard key={course.id} course={course} onRemove={() => removeCourse(course.id)} />
          ))}
        </section>

        <section className="calendar-panel">
          <div className="calendar-toolbar">
            <button onClick={() => setActiveDate(shiftDate(activeDate, view, -1))}>
              <ChevronLeft size={16} />
            </button>
            <strong>{formatCalendarTitle(activeDate, view)}</strong>
            <button onClick={() => setActiveDate(shiftDate(activeDate, view, 1))}>
              <ChevronRight size={16} />
            </button>
          </div>

          <div className={`calendar-grid ${view}`}>
            {view === "year"
              ? visibleDays.map((month) => (
                  <YearMonthCard key={format(month, "yyyy-MM")} month={month} tasks={state.tasks} />
                ))
              : visibleDays.map((day) => {
                  const key = format(day, "yyyy-MM-dd");
                  const dayTasks = groupedTasks[key] || [];
                  const load = dayTasks.reduce((sum, task) => sum + getEstimatedMinutes(task), 0);
                  const overloaded = load > dailyCapacityMinutes;
                  return (
                    <DayCell
                      key={key}
                      day={day}
                      activeDate={activeDate}
                      view={view}
                      tasks={dayTasks}
                      overloaded={overloaded}
                      load={load}
                      capacity={dailyCapacityMinutes}
                      onDropTask={moveTask}
                      onUpdateTask={updateTask}
                      resourceDraft={resourceDraft}
                      setResourceDraft={setResourceDraft}
                      addResource={addResource}
                    />
                  );
                })}
          </div>
        </section>
      </main>
    </div>
  );
}

async function scrapeCourse(url) {
  const response = await fetch(`${API_URL}/scrape`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data.course;
}

function needsAb620Refresh(course) {
  if (!/\/training\/courses\/ab-620t00/i.test(course.url || "")) return false;
  const titles = (course.learningPaths || []).map((path) => path.title);
  const firstPathMinutes = course.learningPaths?.[0]?.minutes;
  return titles.length !== AB_620_PATH_TITLES.length || firstPathMinutes !== 137 || AB_620_PATH_TITLES.some((title, index) => titles[index] !== title);
}

function mergeRefreshedCourse(current, refreshed) {
  return {
    ...refreshed,
    id: current.id,
    resources: current.resources || refreshed.resources || [],
    status: current.status || refreshed.status,
    learningPaths: refreshed.learningPaths.map((path) => {
      const existingPath = (current.learningPaths || []).find((candidate) => candidate.title === path.title);
      return {
        ...path,
        id: existingPath?.id || path.id,
        resources: existingPath?.resources || path.resources || [],
        status: existingPath?.status || path.status
      };
    })
  };
}

function sameCourseUrl(left, right) {
  return normalizeCourseUrl(left) === normalizeCourseUrl(right);
}

function normalizeCourseUrl(url = "") {
  return url.replace(/\/+$/, "").toLowerCase();
}

function CourseCard({ course, onRemove }) {
  return (
    <article className="course-card">
      <div className="course-head">
        <div>
          <h3>{course.title}</h3>
          <p>{course.overview}</p>
          <a href={course.url} target="_blank" rel="noreferrer">
            <ExternalLink size={14} /> Course
          </a>
        </div>
        <button className="icon danger" onClick={onRemove} title="Remove course">
          <Trash2 size={16} />
        </button>
      </div>
      <div className="path-list">
        {course.learningPaths.map((path) => (
          <details key={path.id}>
            <summary>
              <span>{path.title}</span>
              <small>{formatDuration(path.minutes)} · {path.modules.length} modules</small>
            </summary>
            {path.modules.map((module) => (
              <div className="module-row" key={module.id}>
                <span>{module.title}</span>
                <small>{formatDuration(module.minutes || 30)}</small>
              </div>
            ))}
          </details>
        ))}
      </div>
    </article>
  );
}

function DayCell({ day, activeDate, view, tasks, overloaded, load, capacity, onDropTask, onUpdateTask, resourceDraft, setResourceDraft, addResource }) {
  return (
    <div
      className={`day-cell ${!isSameMonth(day, activeDate) && view === "month" ? "muted" : ""} ${isSameDay(day, new Date()) ? "today" : ""} ${overloaded ? "overloaded" : ""}`}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        const taskId = event.dataTransfer.getData("task-id");
        if (taskId) onDropTask(taskId, day);
      }}
    >
      <div className="day-head">
        <strong>{format(day, view === "day" ? "EEE, MMM d" : "d")}</strong>
        <span>{formatDuration(load)} / {formatDuration(capacity)}</span>
      </div>
      <div className="task-list">
        {tasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            view={view}
            onUpdateTask={onUpdateTask}
            resourceDraft={resourceDraft}
            setResourceDraft={setResourceDraft}
            addResource={addResource}
          />
        ))}
      </div>
    </div>
  );
}

function TaskCard({ task, view, onUpdateTask, resourceDraft, setResourceDraft, addResource }) {
  const showActual = view === "day" || view === "week";
  const showResources = view === "day";
  const actualHours = roundHours(Number(task.actualMinutes || 0) / 60);
  return (
    <article className={`task-card ${task.status || "not-started"}`} draggable onDragStart={(event) => event.dataTransfer.setData("task-id", task.id)}>
      <div className="task-top">
        <GripVertical size={14} />
        <StatusDot status={task.status} />
        <select value={task.status || "not-started"} onChange={(event) => onUpdateTask(task.id, { status: event.target.value })}>
          <option value="not-started">Yet to start</option>
          <option value="in-progress">In progress</option>
          <option value="complete">Complete</option>
        </select>
      </div>
      <h4>{task.title || task.moduleTitle}</h4>
      <p>{task.learningPathTitle || task.courseTitle}</p>
      <div className="task-meta">
        <span>Module {task.moduleIndex || "?"}/{task.moduleTotal || "?"}</span>
        <span><Clock size={13} /> {formatDuration(getEstimatedMinutes(task))}</span>
        {task.segmentTotal > 1 && <span>Part {task.segmentIndex}/{task.segmentTotal}</span>}
      </div>
      {showActual && (
        <label className="actual-input">
          Actual hours
          <input
            type="number"
            min="0"
            step="0.25"
            value={actualHours}
            onChange={(event) => onUpdateTask(task.id, { actualMinutes: Math.round(Number(event.target.value || 0) * 60) })}
          />
        </label>
      )}
      {showResources && (
        <ResourceEditor targetType="task" targetId={task.id} resources={task.resources} draft={resourceDraft} setDraft={setResourceDraft} addResource={addResource} />
      )}
    </article>
  );
}

function YearMonthCard({ month, tasks }) {
  const monthTasks = tasks.filter((task) => differenceInCalendarMonths(parseISO(task.scheduledDate), month) === 0);
  const tasksByDay = groupByDate(monthTasks);
  const dates = Object.keys(tasksByDay).sort();
  return (
    <article className="year-month-card">
      <header>
        <strong>{format(month, "MMM")}</strong>
        <span>{monthTasks.length} cards</span>
      </header>
      <div className="year-day-list">
        {dates.length ? (
          dates.map((date) => (
            <div className="year-day" key={date}>
              <span>{format(parseISO(date), "d")}</span>
              <div className="year-dots">
                {tasksByDay[date].slice(0, 5).map((task) => (
                  <StatusDot key={task.id} status={task.status} />
                ))}
                {tasksByDay[date].length > 5 && <small>+{tasksByDay[date].length - 5}</small>}
              </div>
            </div>
          ))
        ) : (
          <p>No planned work</p>
        )}
      </div>
    </article>
  );
}

function StatusDot({ status = "not-started" }) {
  return <span className={`status-dot ${status}`} title={statusLabel(status)}></span>;
}

function statusLabel(status) {
  if (status === "complete") return "Complete";
  if (status === "in-progress") return "In progress";
  return "Yet to start";
}

function ResourceEditor({ targetType, targetId, resources = [], draft, setDraft, addResource }) {
  const key = `${targetType}:${targetId}`;
  return (
    <div className="resource-editor">
      <div className="resources">
        {resources.map((resource) =>
          resource.type === "link" ? (
            <a key={resource.id} href={resource.value} target="_blank" rel="noreferrer"><LinkIcon size={12} /> {resource.value}</a>
          ) : (
            <span key={resource.id}>{resource.value}</span>
          )
        )}
      </div>
      <div className="resource-input">
        <input value={draft[key] || ""} onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))} placeholder="Add note or link" />
        <button className="icon" onClick={() => addResource(targetType, targetId)} title="Add resource">
          <Plus size={14} />
        </button>
      </div>
    </div>
  );
}

function Metric({ icon, label, value, detail }) {
  return (
    <article className="metric">
      {icon}
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
    </article>
  );
}

function usePersistentState() {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState(() => {
    try {
      return migrateState(JSON.parse(localStorage.getItem(STORAGE_KEY)) || seed);
    } catch {
      return seed;
    }
  });

  useEffect(() => {
    let active = true;
    async function loadRemoteState() {
      if (!supabase) {
        setReady(true);
        return;
      }
      const { data, error } = await supabase.from("app_state").select("payload").eq("id", "default").maybeSingle();
      if (active && !error && data?.payload) {
        setState(migrateState(data.payload));
      }
      if (active) setReady(true);
    }
    loadRemoteState();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (!ready || !supabase) return;
    const timeout = window.setTimeout(() => {
      supabase.from("app_state").upsert({ id: "default", payload: state, updated_at: new Date().toISOString() }).then(({ error }) => {
        if (error) console.warn(error.message);
      });
    }, 500);
    return () => window.clearTimeout(timeout);
  }, [ready, state]);

  return [state, setState];
}

function migrateState(value) {
  const settings = value.settings || seed.settings;
  return {
    ...seed,
    ...value,
    settings: {
      ...seed.settings,
      ...settings,
      dailyEffortHours: Number(settings.dailyEffortHours ?? Number(settings.dailyEffortMinutes || 180) / 60),
      exceptions: normalizeExceptions(settings.exceptions || [])
    },
    tasks: (value.tasks || []).map(normalizeTask)
  };
}

function normalizeTask(task) {
  const estimatedMinutes = getEstimatedMinutes(task);
  return {
    ...task,
    estimatedMinutes,
    minutes: estimatedMinutes,
    actualMinutes: Number(task.actualMinutes || 0),
    status: task.status || "not-started"
  };
}

function normalizeExceptions(exceptions) {
  const dates = new Set();
  for (const exception of exceptions || []) {
    if (exception.date) {
      dates.add(exception.date);
      continue;
    }
    if (!exception.start) continue;
    const start = parseISO(exception.start);
    const end = parseISO(exception.end || exception.start);
    const days = Math.max(0, differenceInCalendarDays(end, start));
    for (let offset = 0; offset <= days; offset += 1) {
      dates.add(format(addDays(start, offset), "yyyy-MM-dd"));
    }
  }
  return [...dates].sort().map((date) => ({ date }));
}

function getVisibleDays(activeDate, view) {
  if (view === "day") return [activeDate];
  if (view === "week") return rangeDays(startOfWeek(activeDate), endOfWeek(activeDate));
  if (view === "year") {
    return Array.from({ length: 12 }, (_, index) => startOfMonth(addMonths(startOfMonth(activeDate), index - activeDate.getMonth())));
  }
  return rangeDays(startOfWeek(startOfMonth(activeDate)), endOfWeek(endOfMonth(activeDate)));
}

function rangeDays(start, end) {
  const days = [];
  for (let cursor = start; cursor <= end; cursor = addDays(cursor, 1)) days.push(cursor);
  return days;
}

function shiftDate(date, view, amount) {
  if (view === "day") return addDays(date, amount);
  if (view === "week") return addWeeks(date, amount);
  if (view === "year") return addMonths(date, amount * 12);
  return addMonths(date, amount);
}

function formatCalendarTitle(date, view) {
  if (view === "day") return format(date, "EEEE, MMM d, yyyy");
  if (view === "week") return `Week of ${format(startOfWeek(date), "MMM d, yyyy")}`;
  if (view === "year") return format(date, "yyyy");
  return format(date, "MMMM yyyy");
}

function groupByDate(tasks) {
  return tasks.reduce((groups, task) => {
    groups[task.scheduledDate] ||= [];
    groups[task.scheduledDate].push(task);
    return groups;
  }, {});
}

function getAnalytics(tasks) {
  const done = tasks.filter((task) => task.status === "complete").length;
  const total = tasks.length || 1;
  const planned = tasks.reduce((sum, task) => sum + getEstimatedMinutes(task), 0);
  const actual = tasks.reduce((sum, task) => sum + Number(task.actualMinutes || 0), 0);
  const completedDates = tasks.filter((task) => task.status === "complete").map((task) => parseISO(task.scheduledDate)).sort((a, b) => a - b);
  const weeks = completedDates.length > 1 ? Math.max(1, differenceInCalendarDays(completedDates.at(-1), completedDates[0]) / 7) : 1;
  const loggedEstimate = tasks
    .filter((task) => Number(task.actualMinutes || 0) > 0)
    .reduce((sum, task) => sum + getEstimatedMinutes(task), 0);
  const paceAccuracy = actual && loggedEstimate
    ? Math.max(0, Math.min(200, Math.round((1 - Math.abs(loggedEstimate - actual) / loggedEstimate) * 100)))
    : null;
  return {
    done,
    total: tasks.length,
    progress: Math.round((done / total) * 100),
    plannedHours: formatHours(planned),
    actualHours: formatHours(actual),
    velocity: Math.round(done / weeks),
    performance: paceAccuracy === null ? "--" : `${paceAccuracy}%`
  };
}

function getDailyCapacityMinutes(settings) {
  const hours = Number(settings.dailyEffortHours ?? Number(settings.dailyEffortMinutes || 180) / 60);
  const gracePercent = Number(settings.gracePercent || 0);
  return Math.max(15, Math.round(hours * 60 * (1 - gracePercent / 100)));
}

function getEstimatedMinutes(task) {
  return Number(task.estimatedMinutes || task.minutes || 30);
}

function formatDuration(minutes = 0) {
  const total = Math.round(Number(minutes || 0));
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours && mins) return `${hours}h ${mins}m`;
  if (hours) return `${hours}h`;
  return `${mins}m`;
}

function formatHours(minutes = 0) {
  const hours = Number(minutes || 0) / 60;
  return `${roundHours(hours)}h`;
}

function roundHours(hours) {
  const rounded = Math.round(Number(hours || 0) * 100) / 100;
  return Number.isInteger(rounded) ? rounded : rounded.toFixed(2);
}

createRoot(document.getElementById("root")).render(<App />);
