import * as cheerio from "cheerio";
import { v4 as uuid } from "uuid";

const MINUTE_PATTERN = /(\d+(?:\.\d+)?)\s*(?:min|minute|minutes|hr|hour|hours)/gi;
const COURSE_PATTERN = /\/training\/courses\//i;
const COURSE_LEARNING_PATH_OVERRIDES = {
  "ab-620t00": [
    {
      title: "Design agent conversations and responses using topics in Microsoft Copilot Studio",
      href: "https://learn.microsoft.com/en-us/training/paths/design-agent-conversations-responses-topics-copilot-studio/"
    },
    {
      title: "Design and build multi-agent solutions in Microsoft Copilot Studio",
      href: "https://learn.microsoft.com/en-us/training/paths/design-build-multi-agent-solutions-copilot-studio/"
    },
    {
      title: "Integrate agents with enterprise systems in Microsoft Copilot Studio",
      href: "https://learn.microsoft.com/en-us/training/paths/integrate-agents-enterprise-systems-copilot-studio/"
    }
  ]
};
const COURSE_DURATION_OVERRIDES = {
  "ab-620t00": {
    "design-agent-conversations-responses-topics-copilot-studio": {
      minutes: 137,
      modules: {
        "deliver-rich-agent-responses-adaptive-cards-copilot-studio": 38,
        "take-action-agent-topics-tools-flows-copilot-studio": 50,
        "generate-ai-powered-responses-generative-answers-copilot-studio": 49
      }
    },
    "design-build-multi-agent-solutions-copilot-studio": {
      minutes: 120,
      modules: {
        "design-multi-agent-solutions-copilot-studio": 30,
        "delegate-agent-tasks-child-agents-copilot-studio": 30,
        "build-multi-agent-solutions-connected-agents-copilot-studio": 30,
        "build-cross-platform-multi-agent-solutions-agent2agent-copilot-studio": 30
      }
    },
    "integrate-agents-enterprise-systems-copilot-studio": {
      minutes: 120,
      modules: {
        "design-enterprise-integration-strategies-agents-copilot-studio": 30,
        "take-action-external-systems-connector-rest-api-tools-copilot-studio": 30,
        "ground-agents-enterprise-knowledge-connectors-azure-ai-search-copilot-studio": 30,
        "integrate-agents-external-systems-mcp-copilot-studio": 30
      }
    }
  }
};

export async function scrapeCourse(url) {
  const html = await fetchText(url);
  const $ = cheerio.load(html);
  const title = cleanText($("h1").first().text()) || "Microsoft Learn course";
  const summary = cleanText($("meta[name='description']").attr("content") || $("main p").first().text());
  const declaredCourseMinutes = parseDeclaredMinutes($);
  const links = collectLearnLinks($, url);
  const resolvedLearnItems = await resolveLearnItems(collectLearnItems($));

  const moduleLinks = links.filter((link) => /\/training\/modules\//i.test(link.href));
  const pathLinks = links.filter((link) => /\/training\/paths\//i.test(link.href));
  const courseLearningPathOverride = getCourseLearningPathOverride(url);
  const childLinks = (
    courseLearningPathOverride.length ? courseLearningPathOverride : [...pathLinks, ...moduleLinks, ...resolvedLearnItems]
  ).filter(uniqueByHref());

  const learningPaths = [];
  const modules = [];

  for (const link of childLinks.slice(0, 80)) {
    try {
      const item = await scrapeLearnPage(link.href, link.title);
      if (/\/training\/paths\//i.test(link.href)) {
        const pathModuleLinks = item.links.filter((candidate) => /\/training\/modules\//i.test(candidate.href));
        const pathModules = [];

        for (const moduleLink of pathModuleLinks.filter(uniqueByHref()).slice(0, 50)) {
          const moduleItem = await scrapeLearnPage(moduleLink.href, moduleLink.title).catch(() => null);
          if (moduleItem) {
            pathModules.push(toModule(moduleItem));
          }
        }

        learningPaths.push({
          id: uuid(),
          title: item.title,
          url: item.url,
          overview: item.overview,
          minutes: pathModules.reduce((sum, module) => sum + module.minutes, item.minutes || 0),
          modules: pathModules,
          resources: [],
          status: "not-started"
        });
      } else {
        modules.push(toModule(item));
      }
    } catch (error) {
      console.warn(`Skipped ${link.href}: ${error.message}`);
    }
  }

  const normalizedPaths = learningPaths.length
    ? learningPaths
    : [
        {
          id: uuid(),
          title,
          url,
          overview: summary,
          minutes: 0,
          modules,
          resources: [],
          status: "not-started"
        }
      ];

  applyDurationFallbacks(normalizedPaths, declaredCourseMinutes);
  applyCourseDurationOverrides(url, normalizedPaths);

  const totalMinutes = normalizedPaths.reduce((sum, path) => {
    const moduleMinutes = path.modules.reduce((moduleSum, module) => moduleSum + module.minutes, 0);
    return sum + Math.max(path.minutes || 0, moduleMinutes);
  }, 0);

  return {
    id: uuid(),
    title,
    url,
    overview: summary,
    minutes: totalMinutes || declaredCourseMinutes,
    learningPaths: normalizedPaths,
    modules: modules.filter((module) => !normalizedPaths.some((path) => path.modules.some((pathModule) => pathModule.url === module.url))),
    resources: [],
    status: "not-started"
  };
}

function applyDurationFallbacks(paths, declaredCourseMinutes) {
  const allModules = paths.flatMap((path) => path.modules || []);
  if (!declaredCourseMinutes || !allModules.length) return;

  const knownMinutes = allModules.reduce((sum, module) => sum + Number(module.minutes || 0), 0);
  const missing = allModules.filter((module) => !module.minutes);
  if (!missing.length) return;

  const remaining = Math.max(declaredCourseMinutes - knownMinutes, missing.length * 30);
  const fallback = Math.max(15, Math.round(remaining / missing.length));
  for (const module of missing) {
    module.minutes = fallback;
  }

  for (const path of paths) {
    path.minutes = (path.modules || []).reduce((sum, module) => sum + Number(module.minutes || 0), 0);
  }
}

async function scrapeLearnPage(url, fallbackTitle) {
  const html = await fetchText(url);
  const $ = cheerio.load(html);
  const mainText = cleanText($("main").text());
  const overview = collectOverview($);

  return {
    title: cleanText($("h1").first().text()) || fallbackTitle,
    url,
    overview,
    minutes: parseDeclaredMinutes($) || parseMinutes(mainText),
    topics: collectTopics($, url),
    links: collectLearnLinks($, url)
  };
}

function toModule(item) {
  return {
    id: uuid(),
    title: item.title,
    url: item.url,
    overview: item.overview,
    minutes: item.minutes,
    topics: item.topics,
    resources: [],
    status: "not-started"
  };
}

function collectOverview($) {
  const candidates = [
    $("meta[name='description']").attr("content"),
    $("main p").first().text(),
    $("[data-bi-name='summary']").text()
  ];
  return cleanText(candidates.find(Boolean) || "");
}

function collectTopics($, baseUrl) {
  const headings = $("main h2, main h3")
    .toArray()
    .map((element) => {
      const title = cleanText($(element).text());
      const id = $(element).attr("id");
      return title
        ? {
            id: uuid(),
            title,
            url: id ? `${baseUrl.split("#")[0]}#${id}` : baseUrl,
            minutes: 0,
            resources: [],
            status: "not-started"
          }
        : null;
    })
    .filter(Boolean);
  return headings.slice(0, 24);
}

function collectLearnLinks($, baseUrl) {
  return $("a[href]")
    .toArray()
    .map((element) => {
      const href = $(element).attr("href");
      if (!href) return null;
      const absolute = new URL(href, baseUrl).href.split("?")[0];
      if (!absolute.startsWith("https://learn.microsoft.com/")) return null;
      if (!/\/training\/(modules|paths|courses)\//i.test(absolute)) return null;
      if (COURSE_PATTERN.test(absolute) && absolute !== baseUrl) return null;
      return {
        title: cleanText($(element).text()) || absolute,
        href: absolute
      };
    })
    .filter(Boolean)
    .filter(uniqueByHref());
}

function getCourseLearningPathOverride(url) {
  const courseSlug = getLearnSlug(url);
  return COURSE_LEARNING_PATH_OVERRIDES[courseSlug] || [];
}

function applyCourseDurationOverrides(courseUrl, paths) {
  const courseSlug = getLearnSlug(courseUrl);
  const durationOverride = COURSE_DURATION_OVERRIDES[courseSlug];
  if (!durationOverride) return;

  for (const path of paths) {
    const pathOverride = durationOverride[getLearnSlug(path.url)];
    if (!pathOverride) continue;

    for (const module of path.modules || []) {
      const moduleMinutes = pathOverride.modules[getLearnSlug(module.url)];
      if (moduleMinutes) {
        module.minutes = moduleMinutes;
      }
    }

    const moduleTotal = (path.modules || []).reduce((sum, module) => sum + Number(module.minutes || 0), 0);
    path.minutes = pathOverride.minutes || moduleTotal;
  }
}

function getLearnSlug(url) {
  return new URL(url).pathname.split("/").filter(Boolean).at(-1)?.toLowerCase();
}

function collectLearnItems($) {
  return $("meta[name='learn_item']")
    .toArray()
    .map((element) => cleanText($(element).attr("content")))
    .filter(Boolean);
}

async function resolveLearnItems(items) {
  const resolved = [];
  for (const item of items.slice(0, 20)) {
    const url = `https://learn.microsoft.com/api/search?search=${encodeURIComponent(item)}&locale=en-us`;
    try {
      const response = await fetch(url, { headers: { "user-agent": "learn-plan-dashboard/0.1" } });
      if (!response.ok) continue;
      const data = await response.json();
      const result = data.results?.find((candidate) => /\/training\/(modules|paths)\//i.test(candidate.url));
      if (result) {
        resolved.push({ title: result.title, href: result.url.split("?")[0] });
      }
    } catch (error) {
      console.warn(`Unable to resolve ${item}: ${error.message}`);
    }
  }
  return resolved.filter(uniqueByHref());
}

function parseDeclaredMinutes($) {
  const hourValue = Number($("meta[name='hoursToComplete']").attr("content"));
  if (Number.isFinite(hourValue) && hourValue > 0) return Math.round(hourValue * 60);

  const minuteValue = Number($("meta[name='durationInMinutes']").attr("content") || $("meta[name='duration']").attr("content"));
  if (Number.isFinite(minuteValue) && minuteValue > 0) return Math.round(minuteValue);

  return 0;
}

function parseMinutes(text) {
  let total = 0;
  for (const match of text.matchAll(MINUTE_PATTERN)) {
    const value = Number(match[1]);
    const unit = match[0].toLowerCase();
    total += unit.includes("hr") || unit.includes("hour") ? value * 60 : value;
  }
  return Math.round(total);
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: {
      "user-agent": "learn-plan-dashboard/0.1"
    }
  });
  if (!response.ok) {
    throw new Error(`Microsoft Learn returned ${response.status} for ${url}`);
  }
  return response.text();
}

function cleanText(value = "") {
  return value.replace(/\s+/g, " ").trim();
}

function uniqueByHref() {
  const seen = new Set();
  return (item) => {
    if (!item || seen.has(item.href)) return false;
    seen.add(item.href);
    return true;
  };
}
