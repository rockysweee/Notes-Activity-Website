import fs from "fs";
import path from "path";
import matter from "gray-matter";
import type {
  ActivityEvent,
  CodeFileItem,
  DsaTopicDetail,
  DsaTopicFrontmatter,
  DsaTopicSummary,
  ProblemItem,
  SearchItem,
  SidebarData,
  SystemDesignFrontmatter,
  SystemDesignTopicDetail,
  SystemDesignTopicSummary,
  TopicStatus,
} from "./types";

const CONTENT_DIR = path.join(process.cwd(), "content");
const DSA_DIR = path.join(CONTENT_DIR, "dsa");
const SD_DIR = path.join(CONTENT_DIR, "system-design");
const ACTIVITY_FILE = path.join(CONTENT_DIR, "activity.json");

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readRawActivityEvents(): ActivityEvent[] {
  if (!fs.existsSync(ACTIVITY_FILE)) return [];
  try {
    const raw = fs.readFileSync(ACTIVITY_FILE, "utf-8");
    return JSON.parse(raw) as ActivityEvent[];
  } catch {
    return [];
  }
}

function isActivityEventValid(ev: ActivityEvent): boolean {
  if (ev.category === "dsa") {
    const topicDir = path.join(DSA_DIR, ev.topicSlug);
    if (!fs.existsSync(path.join(topicDir, "index.md"))) return false;

    if (ev.type === "problem") {
      const targetTitle = ev.title.replace(/^Solved:\s*/i, "").trim();
      const problems = readProblems(topicDir);
      return problems.some(
        (p) => p.status === "Solved" && p.title.trim() === targetTitle
      );
    }

    if (ev.type === "code") {
      const targetFile = ev.title.replace(/^Updated code:\s*/i, "").trim();
      const codeFiles = readCodeFiles(topicDir);
      return codeFiles.some((f) => f.filename.trim() === targetFile);
    }

    return true;
  }

  if (ev.category === "system-design") {
    return fs.existsSync(path.join(SD_DIR, ev.topicSlug, "index.md"));
  }

  return true;
}

function pruneActivityFile(): ActivityEvent[] {
  const raw = readRawActivityEvents();
  const valid = raw.filter(isActivityEventValid);
  if (valid.length !== raw.length && fs.existsSync(ACTIVITY_FILE)) {
    fs.writeFileSync(ACTIVITY_FILE, JSON.stringify(valid, null, 2), "utf-8");
  }
  return valid.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export function getActivityEvents(): ActivityEvent[] {
  return readRawActivityEvents()
    .filter(isActivityEventValid)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export function recordActivityEvent(
  event: Omit<ActivityEvent, "id" | "timestamp" | "date"> & { date?: string }
): ActivityEvent[] {
  ensureDir(CONTENT_DIR);
  const events = pruneActivityFile();
  const date = event.date ?? getTodayDateString();
  const nowIso = new Date().toISOString();

  if (event.type === "notes" || event.type === "code") {
    const existingIdx = events.findIndex(
      (e) =>
        e.date === date &&
        e.type === event.type &&
        e.topicSlug === event.topicSlug &&
        e.title === event.title
    );
    if (existingIdx !== -1) {
      events[existingIdx] = {
        ...events[existingIdx],
        href: event.href,
        timestamp: nowIso,
      };
      fs.writeFileSync(ACTIVITY_FILE, JSON.stringify(events, null, 2), "utf-8");
      return events;
    }
  }

  if (event.type === "problem") {
    const duplicate = events.some(
      (e) =>
        e.date === date &&
        e.type === "problem" &&
        e.topicSlug === event.topicSlug &&
        e.title === event.title
    );
    if (duplicate) return events;
  }

  const newEvent: ActivityEvent = {
    ...event,
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date,
    timestamp: nowIso,
  };

  const updated = [newEvent, ...events];
  fs.writeFileSync(ACTIVITY_FILE, JSON.stringify(updated, null, 2), "utf-8");
  return updated;
}

function readProblems(topicDir: string): ProblemItem[] {
  const filePath = path.join(topicDir, "problems.json");
  if (!fs.existsSync(filePath)) return [];
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8")) as ProblemItem[];
  } catch {
    return [];
  }
}

function readCodeFiles(topicDir: string): CodeFileItem[] {
  const filePath = path.join(topicDir, "code.json");
  if (!fs.existsSync(filePath)) return [];
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8")) as CodeFileItem[];
  } catch {
    return [];
  }
}

export function getDsaTopics(): DsaTopicSummary[] {
  if (!fs.existsSync(DSA_DIR)) return [];
  const entries = fs.readdirSync(DSA_DIR, { withFileTypes: true });
  const topics: DsaTopicSummary[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const topicDir = path.join(DSA_DIR, entry.name);
    const mdPath = path.join(topicDir, "index.md");
    if (!fs.existsSync(mdPath)) continue;

    const raw = fs.readFileSync(mdPath, "utf-8");
    const { data } = matter(raw);
    const problems = readProblems(topicDir);
    const codeFiles = readCodeFiles(topicDir);
    const solvedCount = problems.filter((p) => p.status === "Solved").length;

    topics.push({
      slug: entry.name,
      title: (data.title as string) || entry.name,
      status: (data.status as TopicStatus) || "Learning",
      lastPracticed: (data.lastPracticed as string) || "",
      summary: (data.summary as string) || "",
      order: typeof data.order === "number" ? data.order : 99,
      solvedCount,
      totalProblems: problems.length,
      codeCount: codeFiles.length,
    });
  }

  return topics.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

export function getDsaTopic(slug: string): DsaTopicDetail | null {
  const topicDir = path.join(DSA_DIR, slug);
  const mdPath = path.join(topicDir, "index.md");
  if (!fs.existsSync(mdPath)) return null;

  const raw = fs.readFileSync(mdPath, "utf-8");
  const { data, content } = matter(raw);
  const problems = readProblems(topicDir);
  const codeFiles = readCodeFiles(topicDir);
  const solvedCount = problems.filter((p) => p.status === "Solved").length;

  return {
    slug,
    title: (data.title as string) || slug,
    status: (data.status as TopicStatus) || "Learning",
    lastPracticed: (data.lastPracticed as string) || "",
    summary: (data.summary as string) || "",
    order: typeof data.order === "number" ? data.order : 99,
    solvedCount,
    totalProblems: problems.length,
    codeCount: codeFiles.length,
    content: content.trim(),
    problems,
    codeFiles,
  };
}

export function saveDsaTopicMarkdown(
  slug: string,
  frontmatter: Partial<DsaTopicFrontmatter>,
  markdownBody: string
): DsaTopicDetail | null {
  const existing = getDsaTopic(slug);
  if (!existing) return null;

  const today = getTodayDateString();
  const nextData: DsaTopicFrontmatter = {
    title: frontmatter.title ?? existing.title,
    status: frontmatter.status ?? existing.status,
    lastPracticed: today,
    summary: frontmatter.summary ?? existing.summary,
    order: frontmatter.order ?? existing.order,
  };

  const fileContent = matter.stringify(markdownBody.trim() + "\n", nextData);
  fs.writeFileSync(path.join(DSA_DIR, slug, "index.md"), fileContent, "utf-8");

  recordActivityEvent({
    type: "notes",
    category: "dsa",
    topicSlug: slug,
    topicTitle: nextData.title,
    title: `Updated notes: ${nextData.title}`,
    href: `/dsa/${slug}/notes`,
    weight: 1,
  });

  return getDsaTopic(slug);
}

export function saveDsaProblems(
  slug: string,
  problems: ProblemItem[],
  newlySolvedTitles: string[] = []
): DsaTopicDetail | null {
  const existing = getDsaTopic(slug);
  if (!existing) return null;

  const topicDir = path.join(DSA_DIR, slug);
  fs.writeFileSync(
    path.join(topicDir, "problems.json"),
    JSON.stringify(problems, null, 2),
    "utf-8"
  );

  if (newlySolvedTitles.length > 0) {
    const mdPath = path.join(topicDir, "index.md");
    const raw = fs.readFileSync(mdPath, "utf-8");
    const parsed = matter(raw);
    parsed.data.lastPracticed = getTodayDateString();
    fs.writeFileSync(mdPath, matter.stringify(parsed.content, parsed.data), "utf-8");

    for (const title of newlySolvedTitles) {
      const matched = problems.find(
        (p) => p.status === "Solved" && p.title.trim() === title.trim()
      );
      recordActivityEvent({
        type: "problem",
        category: "dsa",
        topicSlug: slug,
        topicTitle: existing.title,
        title: `Solved: ${title}`,
        href: matched
          ? `/dsa/${slug}/problems#prob-${matched.id}`
          : `/dsa/${slug}/problems`,
        weight: 2,
      });
    }
  }

  // Remove stale activity entries if a problem was deleted or un-solved
  pruneActivityFile();

  return getDsaTopic(slug);
}

export function saveDsaCodeFiles(
  slug: string,
  codeFiles: CodeFileItem[],
  changedFilename?: string
): DsaTopicDetail | null {
  const existing = getDsaTopic(slug);
  if (!existing) return null;

  const topicDir = path.join(DSA_DIR, slug);
  fs.writeFileSync(
    path.join(topicDir, "code.json"),
    JSON.stringify(codeFiles, null, 2),
    "utf-8"
  );

  if (changedFilename) {
    const mdPath = path.join(topicDir, "index.md");
    const raw = fs.readFileSync(mdPath, "utf-8");
    const parsed = matter(raw);
    parsed.data.lastPracticed = getTodayDateString();
    fs.writeFileSync(mdPath, matter.stringify(parsed.content, parsed.data), "utf-8");

    const matched = codeFiles.find(
      (f) => f.filename.trim() === changedFilename.trim()
    );
    recordActivityEvent({
      type: "code",
      category: "dsa",
      topicSlug: slug,
      topicTitle: existing.title,
      title: `Updated code: ${changedFilename}`,
      href: matched
        ? `/dsa/${slug}/code#code-${matched.id}`
        : `/dsa/${slug}/code`,
      weight: 1,
    });
  }

  // Remove stale activity entries if a code file was deleted or renamed
  pruneActivityFile();

  return getDsaTopic(slug);
}

export function createDsaTopic(title: string, summary: string): DsaTopicDetail {
  ensureDir(DSA_DIR);
  const slug = slugify(title) || `topic-${Date.now()}`;
  const topicDir = path.join(DSA_DIR, slug);
  ensureDir(topicDir);

  const existingTopics = getDsaTopics();
  const today = getTodayDateString();
  const frontmatter: DsaTopicFrontmatter = {
    title: title.trim(),
    status: "Learning",
    lastPracticed: today,
    summary: summary.trim() || "Notes, problem tracker, and code files.",
    order: existingTopics.length + 1,
  };

  const body = `## Overview\n\nStart writing your ${title.trim()} notes here. You can paste or drag-and-drop handwritten note images or \`.excalidraw\` files directly into this editor.\n`;
  fs.writeFileSync(
    path.join(topicDir, "index.md"),
    matter.stringify(body, frontmatter),
    "utf-8"
  );
  fs.writeFileSync(path.join(topicDir, "problems.json"), "[]\n", "utf-8");
  fs.writeFileSync(path.join(topicDir, "code.json"), "[]\n", "utf-8");

  recordActivityEvent({
    type: "topic",
    category: "dsa",
    topicSlug: slug,
    topicTitle: frontmatter.title,
    title: `Started topic: ${frontmatter.title}`,
    href: `/dsa/${slug}/notes`,
    weight: 2,
  });

  return getDsaTopic(slug)!;
}

export function getSystemDesignTopics(): SystemDesignTopicSummary[] {
  if (!fs.existsSync(SD_DIR)) return [];
  const entries = fs.readdirSync(SD_DIR, { withFileTypes: true });
  const topics: SystemDesignTopicSummary[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const mdPath = path.join(SD_DIR, entry.name, "index.md");
    if (!fs.existsSync(mdPath)) continue;

    const raw = fs.readFileSync(mdPath, "utf-8");
    const { data } = matter(raw);

    topics.push({
      slug: entry.name,
      title: (data.title as string) || entry.name,
      status: (data.status as TopicStatus) || "Learning",
      lastPracticed: (data.lastPracticed as string) || "",
      summary: (data.summary as string) || "",
      resources: Array.isArray(data.resources) ? data.resources : [],
      githubUrl: (data.githubUrl as string) || "",
      order: typeof data.order === "number" ? data.order : 99,
    });
  }

  return topics.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

export function getSystemDesignTopic(
  slug: string
): SystemDesignTopicDetail | null {
  const mdPath = path.join(SD_DIR, slug, "index.md");
  if (!fs.existsSync(mdPath)) return null;

  const raw = fs.readFileSync(mdPath, "utf-8");
  const { data, content } = matter(raw);

  return {
    slug,
    title: (data.title as string) || slug,
    status: (data.status as TopicStatus) || "Learning",
    lastPracticed: (data.lastPracticed as string) || "",
    summary: (data.summary as string) || "",
    resources: Array.isArray(data.resources) ? data.resources : [],
    githubUrl: (data.githubUrl as string) || "",
    order: typeof data.order === "number" ? data.order : 99,
    content: content.trim(),
  };
}

export function saveSystemDesignTopicMarkdown(
  slug: string,
  frontmatter: Partial<SystemDesignFrontmatter>,
  markdownBody: string
): SystemDesignTopicDetail | null {
  const existing = getSystemDesignTopic(slug);
  if (!existing) return null;

  const today = getTodayDateString();
  const nextData: Record<string, unknown> = {
    title: frontmatter.title ?? existing.title,
    status: frontmatter.status ?? existing.status,
    lastPracticed: today,
    summary: frontmatter.summary ?? existing.summary,
    resources: frontmatter.resources ?? existing.resources ?? [],
    githubUrl: frontmatter.githubUrl ?? existing.githubUrl ?? "",
    order: frontmatter.order ?? existing.order,
  };

  const mdPath = path.join(SD_DIR, slug, "index.md");
  fs.writeFileSync(mdPath, matter.stringify(markdownBody.trim() + "\n", nextData), "utf-8");

  recordActivityEvent({
    type: "notes",
    category: "system-design",
    topicSlug: slug,
    topicTitle: nextData.title as string,
    title: `Updated notes: ${nextData.title}`,
    href: `/system-design/${slug}`,
    weight: 1,
  });

  return getSystemDesignTopic(slug);
}

export function createSystemDesignTopic(
  title: string,
  summary: string
): SystemDesignTopicDetail {
  ensureDir(SD_DIR);
  const slug = slugify(title) || `topic-${Date.now()}`;
  const topicDir = path.join(SD_DIR, slug);
  ensureDir(topicDir);

  const existing = getSystemDesignTopics();
  const today = getTodayDateString();
  const frontmatter = {
    title: title.trim(),
    status: "Learning",
    lastPracticed: today,
    summary: summary.trim() || "Architecture notes, diagrams, and code links.",
    resources: [],
    githubUrl: "",
    order: existing.length + 1,
  };

  const body = `## Overview\n\nWrite your ${title.trim()} notes here. Paste images or drop \`.excalidraw\` diagrams anywhere in the editor.\n`;
  fs.writeFileSync(path.join(topicDir, "index.md"), matter.stringify(body, frontmatter), "utf-8");

  recordActivityEvent({
    type: "topic",
    category: "system-design",
    topicSlug: slug,
    topicTitle: frontmatter.title,
    title: `Started topic: ${frontmatter.title}`,
    href: `/system-design/${slug}`,
    weight: 2,
  });

  return getSystemDesignTopic(slug)!;
}

export function getSidebarData(): SidebarData {
  return {
    dsaTopics: getDsaTopics(),
    systemDesignTopics: getSystemDesignTopics(),
  };
}

export function getSearchIndex(): SearchItem[] {
  const items: SearchItem[] = [];
  const dsaTopics = getDsaTopics();

  for (const topic of dsaTopics) {
    items.push({
      id: `dsa-${topic.slug}`,
      title: topic.title,
      subtitle: `${topic.solvedCount}/${topic.totalProblems} problems • ${topic.status}`,
      category: "DSA",
      href: `/dsa/${topic.slug}/notes`,
    });

    const detail = getDsaTopic(topic.slug);
    if (detail) {
      for (const prob of detail.problems) {
        items.push({
          id: `prob-${topic.slug}-${prob.id}`,
          title: prob.title,
          subtitle: `${topic.title} • ${prob.difficulty} • ${prob.status}`,
          category: "Problem",
          href: `/dsa/${topic.slug}/problems`,
        });
      }
      for (const code of detail.codeFiles) {
        items.push({
          id: `code-${topic.slug}-${code.id}`,
          title: code.filename,
          subtitle: `${topic.title} • ${code.language}`,
          category: "Code",
          href: `/dsa/${topic.slug}/code`,
        });
      }
    }
  }

  const sdTopics = getSystemDesignTopics();
  for (const topic of sdTopics) {
    items.push({
      id: `sd-${topic.slug}`,
      title: topic.title,
      subtitle: `System Design • ${topic.status}`,
      category: "System Design",
      href: `/system-design/${topic.slug}`,
    });
  }

  return items;
}
