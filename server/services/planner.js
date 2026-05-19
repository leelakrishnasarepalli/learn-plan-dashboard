import { addDays, differenceInCalendarDays, formatISO, isBefore, parseISO } from "date-fns";
import { v4 as uuid } from "uuid";

const MIN_NEW_MODULE_MINUTES = 30;
const EFFORT_MULTIPLIER = 2;

export function buildPlan({ courses = [], settings = {} }) {
  const startDate = settings.startDate || formatISO(new Date(), { representation: "date" });
  const dailyEffortHours = Number(settings.dailyEffortHours ?? Number(settings.dailyEffortMinutes || 180) / 60);
  const gracePercent = Number(settings.gracePercent || 0);
  const capacity = Math.max(15, Math.round(dailyEffortHours * 60 * (1 - gracePercent / 100)));
  const exceptions = normalizeExceptions(settings.exceptions || []);
  const items = flattenCourses(courses);
  const tasks = [];
  let cursor = parseISO(startDate);
  let dayLoad = 0;

  for (const item of items) {
    cursor = nextAvailableDate(cursor, exceptions);

    if (dayLoad > 0 && capacity - dayLoad < MIN_NEW_MODULE_MINUTES) {
      cursor = nextAvailableDate(addDays(cursor, 1), exceptions);
      dayLoad = 0;
    }

    let remaining = item.estimatedTotalMinutes;
    const moduleSegments = [];

    while (remaining > 0) {
      cursor = nextAvailableDate(cursor, exceptions);
      let available = capacity - dayLoad;

      if (available <= 0) {
        cursor = nextAvailableDate(addDays(cursor, 1), exceptions);
        dayLoad = 0;
        available = capacity;
      }

      const estimatedMinutes = Math.min(remaining, available);
      const scheduledDate = formatISO(cursor, { representation: "date" });
      moduleSegments.push({
        id: uuid(),
        ...item,
        scheduledDate,
        originalDate: scheduledDate,
        estimatedMinutes,
        minutes: estimatedMinutes,
        actualMinutes: 0,
        status: "not-started",
        moveCount: 0,
        resources: []
      });

      remaining -= estimatedMinutes;
      dayLoad += estimatedMinutes;

      if (remaining > 0) {
        cursor = nextAvailableDate(addDays(cursor, 1), exceptions);
        dayLoad = 0;
      }
    }

    const segmentTotal = moduleSegments.length;
    moduleSegments.forEach((segment, index) => {
      tasks.push({
        ...segment,
        segmentIndex: index + 1,
        segmentTotal
      });
    });
  }

  return tasks;
}

function flattenCourses(courses) {
  const modules = courses.flatMap((course) => {
    const pathModules = (course.learningPaths || []).flatMap((path) =>
      (path.modules || []).length
        ? path.modules.map((module) => toModuleItem(course, path, module))
        : [toModuleItem(course, path, path)]
    );
    const standalone = (course.modules || []).map((module) => toModuleItem(course, null, module));
    return [...pathModules, ...standalone];
  });

  return modules.map((module, index) => ({
    ...module,
    moduleIndex: index + 1,
    moduleTotal: modules.length
  }));
}

function toModuleItem(course, path, module) {
  const sourceModuleMinutes = Math.max(15, Number(module.minutes || 30));
  const estimatedTotalMinutes = sourceModuleMinutes * EFFORT_MULTIPLIER;
  return {
    courseId: course.id,
    courseTitle: course.title,
    learningPathId: path?.id,
    learningPathTitle: path?.title || course.title,
    moduleId: module.id,
    sourceModuleId: module.id,
    moduleTitle: module.title,
    title: module.title,
    url: module.url,
    overview: module.overview,
    topics: module.topics || [],
    sourceModuleMinutes,
    estimatedTotalMinutes,
    type: path ? "module" : "course-module"
  };
}

function nextAvailableDate(date, exceptions) {
  let cursor = date;
  while (isException(cursor, exceptions)) {
    cursor = addDays(cursor, 1);
  }
  return cursor;
}

function normalizeExceptions(exceptions) {
  const dates = new Set();

  for (const exception of exceptions) {
    if (exception.date) {
      dates.add(exception.date);
      continue;
    }

    if (!exception.start) continue;
    const start = parseISO(exception.start);
    const end = parseISO(exception.end || exception.start);
    const days = Math.max(0, differenceInCalendarDays(end, start));
    for (let offset = 0; offset <= days; offset += 1) {
      dates.add(formatISO(addDays(start, offset), { representation: "date" }));
    }
  }

  return [...dates].sort().map((date) => ({ date }));
}

function isException(date, exceptions) {
  const current = formatISO(date, { representation: "date" });
  return exceptions.some((exception) => {
    if (exception.date) return exception.date === current;
    if (!exception.start) return false;
    const start = exception.start;
    const end = exception.end || exception.start;
    return !isBefore(parseISO(current), parseISO(start)) && !isBefore(parseISO(end), parseISO(current));
  });
}
