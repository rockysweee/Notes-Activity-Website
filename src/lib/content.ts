import fs from "fs";
import path from "path";
import matter from "gray-matter";
import type {
  ActivityEvent,
  BaseTopicFrontmatter,
  CodeFileItem,
  DsaTopicDetail,
  HandwrittenNoteItem,
  ProblemItem,
  SearchItem,
  SystemDesignFrontmatter,
  SystemDesignTopicDetail,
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

function readJson<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
  } catch {
    return fallback;
  }
}

function writeJson(filePath: string, data: unknown) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}

function touchLastPracticed(topicDir: string) {
  const mdPath = path.join(topicDir, "index.md");
  if (!fs.existsSync(mdPath)) return;
  const parsed = matter(fs.readFileSync(mdPath, "utf-8"));
  parsed.data.lastPracticed = getTodayDateString();
  fs.writeFileSync(mdPath, matter.stringify(parsed.content, parsed.data), "utf-8");
}

function listTopicSlugs(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(dir, e.name, "index.md")))
    .map((e) => e.name);
}

function filterValidEvents(raw: ActivityEvent[]): ActivityEvent[] {
  const dsaCache = new Map<string, DsaTopicDetail | null>();
  const sdExists = new Map<string, boolean>();

  const getCachedDsa = (slug: string) => {
    if (!dsaCache.has(slug)) dsaCache.set(slug, getDsaTopic(slug));
    return dsaCache.get(slug) ?? null;
  };

  return raw.filter((ev) => {
    if (ev.category === "dsa") {
      const topic = getCachedDsa(ev.topicSlug);
      if (!topic) return false;

      if (ev.type === "problem") {
        const targetTitle = ev.title.replace(/^Solved:\s*/i, "").trim();
        return topic.problems.some(
          (p) => p.status === "Solved" && p.title.trim() === targetTitle
        );
      }
      if (ev.type === "code") {
        const targetFile = ev.title.replace(/^Updated code:\s*/i, "").trim();
        return topic.codeFiles.some((f) => f.filename.trim() === targetFile);
      }
      if (ev.type === "handwritten") {
        const m = ev.href.match(/#hw-(.+)$/);
        return m
          ? topic.handwrittenNotes.some((n) => n.id === m[1])
          : topic.handwrittenNotes.length > 0;
      }
      return true;
    }

    if (ev.category === "system-design") {
      if (!sdExists.has(ev.topicSlug)) {
        sdExists.set(
          ev.topicSlug,
          fs.existsSync(path.join(SD_DIR, ev.topicSlug, "index.md"))
        );
      }
      return sdExists.get(ev.topicSlug) ?? false;
    }

    return true;
  });
}

function pruneActivityFile(): ActivityEvent[] {
  const raw = readJson<ActivityEvent[]>(ACTIVITY_FILE, []);
  const valid = filterValidEvents(raw);
  if (valid.length !== raw.length && fs.existsSync(ACTIVITY_FILE)) {
    writeJson(ACTIVITY_FILE, valid);
  }
  return valid.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export function getActivityEvents(): ActivityEvent[] {
  const raw = readJson<ActivityEvent[]>(ACTIVITY_FILE, []);
  return filterValidEvents(raw).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export function recordActivityEvent(
  event: Omit<ActivityEvent, "id" | "timestamp" | "date">
): ActivityEvent[] {
  const events = pruneActivityFile();
  const date = getTodayDateString();
  const nowIso = new Date().toISOString();

  if (event.type === "notes" || event.type === "code") {
    const idx = events.findIndex(
      (e) =>
        e.date === date &&
        e.type === event.type &&
        e.topicSlug === event.topicSlug &&
        e.title === event.title
    );
    if (idx !== -1) {
      events[idx] = { ...events[idx], href: event.href, timestamp: nowIso };
      writeJson(ACTIVITY_FILE, events);
      return events;
    }
  }

  if (event.type === "problem" || event.type === "handwritten") {
    if (events.some((e) => e.date === date && e.type === event.type && e.href === event.href)) {
      return events;
    }
  }

  const updated: ActivityEvent[] = [
    {
      ...event,
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date,
      timestamp: nowIso,
    },
    ...events,
  ];
  writeJson(ACTIVITY_FILE, updated);
  return updated;
}

export function getDsaTopic(slug: string): DsaTopicDetail | null {
  const topicDir = path.join(DSA_DIR, slug);
  const mdPath = path.join(topicDir, "index.md");
  if (!fs.existsSync(mdPath)) return null;

  const { data, content } = matter(fs.readFileSync(mdPath, "utf-8"));
  const problems = readJson<ProblemItem[]>(path.join(topicDir, "problems.json"), []);
  const codeFiles = readJson<CodeFileItem[]>(path.join(topicDir, "code.json"), []);
  const handwrittenNotes = readJson<HandwrittenNoteItem[]>(
    path.join(topicDir, "handwritten.json"),
    []
  );

  return {
    slug,
    title: (data.title as string) || slug,
    status: (data.status as TopicStatus) || "Learning",
    lastPracticed: (data.lastPracticed as string) || "",
    summary: (data.summary as string) || "",
    order: typeof data.order === "number" ? data.order : 99,
    solvedCount: problems.filter((p) => p.status === "Solved").length,
    totalProblems: problems.length,
    codeCount: codeFiles.length,
    handwrittenCount: handwrittenNotes.length,
    content: content.trim(),
    problems,
    codeFiles,
    handwrittenNotes,
  };
}

export function getDsaTopics(): DsaTopicDetail[] {
  return listTopicSlugs(DSA_DIR)
    .map(getDsaTopic)
    .filter((t): t is DsaTopicDetail => Boolean(t))
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

export function saveDsaTopicMarkdown(
  slug: string,
  frontmatter: Partial<BaseTopicFrontmatter>,
  docBody: string
): boolean {
  const existing = getDsaTopic(slug);
  if (!existing) return false;

  const nextData: BaseTopicFrontmatter = {
    title: frontmatter.title ?? existing.title,
    status: frontmatter.status ?? existing.status,
    lastPracticed: getTodayDateString(),
    summary: frontmatter.summary ?? existing.summary,
    order: frontmatter.order ?? existing.order,
  };

  fs.writeFileSync(
    path.join(DSA_DIR, slug, "index.md"),
    matter.stringify(docBody.trim() + "\n", nextData),
    "utf-8"
  );

  recordActivityEvent({
    type: "notes",
    category: "dsa",
    topicSlug: slug,
    topicTitle: nextData.title,
    title: `Updated notes: ${nextData.title}`,
    href: `/dsa/${slug}/notes`,
    weight: 1,
  });

  return true;
}

export function saveDsaHandwrittenNotes(
  slug: string,
  notes: HandwrittenNoteItem[],
  addedItems: HandwrittenNoteItem[] = []
): boolean {
  const existing = getDsaTopic(slug);
  if (!existing) return false;

  const topicDir = path.join(DSA_DIR, slug);
  writeJson(path.join(topicDir, "handwritten.json"), notes);

  if (addedItems.length > 0) {
    touchLastPracticed(topicDir);
    for (const item of addedItems) {
      recordActivityEvent({
        type: "handwritten",
        category: "dsa",
        topicSlug: slug,
        topicTitle: existing.title,
        title: `Added handwritten note: ${item.caption || existing.title}`,
        href: `/dsa/${slug}/handwritten#hw-${item.id}`,
        weight: 1,
      });
    }
  } else {
    pruneActivityFile();
  }

  return true;
}

export function saveDsaProblems(
  slug: string,
  problems: ProblemItem[],
  newlySolvedTitles: string[] = []
): boolean {
  const existing = getDsaTopic(slug);
  if (!existing) return false;

  const topicDir = path.join(DSA_DIR, slug);
  writeJson(path.join(topicDir, "problems.json"), problems);

  if (newlySolvedTitles.length > 0) {
    touchLastPracticed(topicDir);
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
  } else {
    pruneActivityFile();
  }

  return true;
}

export function saveDsaCodeFiles(
  slug: string,
  codeFiles: CodeFileItem[],
  changedFilename?: string
): boolean {
  const existing = getDsaTopic(slug);
  if (!existing) return false;

  const topicDir = path.join(DSA_DIR, slug);
  writeJson(path.join(topicDir, "code.json"), codeFiles);

  if (changedFilename) {
    touchLastPracticed(topicDir);
    const matched = codeFiles.find(
      (f) => f.filename.trim() === changedFilename.trim()
    );
    recordActivityEvent({
      type: "code",
      category: "dsa",
      topicSlug: slug,
      topicTitle: existing.title,
      title: `Updated code: ${changedFilename}`,
      href: matched ? `/dsa/${slug}/code#code-${matched.id}` : `/dsa/${slug}/code`,
      weight: 1,
    });
  } else {
    pruneActivityFile();
  }

  return true;
}

export function getSystemDesignTopic(slug: string): SystemDesignTopicDetail | null {
  const mdPath = path.join(SD_DIR, slug, "index.md");
  if (!fs.existsSync(mdPath)) return null;

  const { data, content } = matter(fs.readFileSync(mdPath, "utf-8"));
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

export function getSystemDesignTopics(): SystemDesignTopicDetail[] {
  return listTopicSlugs(SD_DIR)
    .map(getSystemDesignTopic)
    .filter((t): t is SystemDesignTopicDetail => Boolean(t))
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

export function saveSystemDesignTopicMarkdown(
  slug: string,
  frontmatter: Partial<SystemDesignFrontmatter>,
  docBody: string
): boolean {
  const existing = getSystemDesignTopic(slug);
  if (!existing) return false;

  const nextData: SystemDesignFrontmatter = {
    title: frontmatter.title ?? existing.title,
    status: frontmatter.status ?? existing.status,
    lastPracticed: getTodayDateString(),
    summary: frontmatter.summary ?? existing.summary,
    resources: frontmatter.resources ?? existing.resources ?? [],
    githubUrl: frontmatter.githubUrl ?? existing.githubUrl ?? "",
    order: frontmatter.order ?? existing.order,
  };

  fs.writeFileSync(
    path.join(SD_DIR, slug, "index.md"),
    matter.stringify(docBody.trim() + "\n", nextData),
    "utf-8"
  );

  recordActivityEvent({
    type: "notes",
    category: "system-design",
    topicSlug: slug,
    topicTitle: nextData.title,
    title: `Updated notes: ${nextData.title}`,
    href: `/system-design/${slug}`,
    weight: 1,
  });

  return true;
}

export function reorderSystemDesignTopics(orderedSlugs: string[]): boolean {
  if (!Array.isArray(orderedSlugs) || orderedSlugs.length === 0) return false;

  orderedSlugs.forEach((slug, idx) => {
    const mdPath = path.join(SD_DIR, slug, "index.md");
    if (!fs.existsSync(mdPath)) return;
    const parsed = matter(fs.readFileSync(mdPath, "utf-8"));
    parsed.data.order = idx + 1;
    fs.writeFileSync(mdPath, matter.stringify(parsed.content, parsed.data), "utf-8");
  });

  return true;
}

function createTopicBase(
  kind: "dsa" | "system-design",
  title: string,
  summary: string
): { slug: string; title: string } {
  const isDsa = kind === "dsa";
  const baseDir = isDsa ? DSA_DIR : SD_DIR;
  const slug = slugify(title) || `topic-${Date.now()}`;
  const topicDir = path.join(baseDir, slug);
  fs.mkdirSync(topicDir, { recursive: true });

  const order = listTopicSlugs(baseDir).length + 1;
  const cleanTitle = title.trim();
  const frontmatter = {
    title: cleanTitle,
    status: "Learning" as TopicStatus,
    lastPracticed: getTodayDateString(),
    summary:
      summary.trim() ||
      (isDsa
        ? "Handwritten notes, notes, problem tracker, and code."
        : "Architecture notes, diagrams, and code links."),
    ...(isDsa ? {} : { resources: [], githubUrl: "" }),
    order,
  };

  const body = `<h2>Overview</h2><p>Start writing your ${cleanTitle} notes here.</p>\n`;
  fs.writeFileSync(path.join(topicDir, "index.md"), matter.stringify(body, frontmatter), "utf-8");

  if (isDsa) {
    for (const file of ["handwritten.json", "problems.json", "code.json"]) {
      writeJson(path.join(topicDir, file), []);
    }
  }

  recordActivityEvent({
    type: "topic",
    category: kind,
    topicSlug: slug,
    topicTitle: cleanTitle,
    title: `Started topic: ${cleanTitle}`,
    href: isDsa ? `/dsa/${slug}/notes` : `/system-design/${slug}`,
    weight: 2,
  });

  return { slug, title: cleanTitle };
}

export function createDsaTopic(title: string, summary: string) {
  return createTopicBase("dsa", title, summary);
}

export function createSystemDesignTopic(title: string, summary: string) {
  return createTopicBase("system-design", title, summary);
}

export function getSearchIndex(
  dsaTopics = getDsaTopics(),
  sdTopics = getSystemDesignTopics()
): SearchItem[] {
  const items: SearchItem[] = [];

  for (const topic of dsaTopics) {
    items.push({
      title: topic.title,
      subtitle: `${topic.solvedCount}/${topic.totalProblems} problems • ${topic.status}`,
      category: "DSA",
      href: `/dsa/${topic.slug}/notes`,
    });

    for (const prob of topic.problems) {
      items.push({
        title: prob.title,
        subtitle: `${topic.title} • ${prob.difficulty} • ${prob.status}`,
        category: "Problem",
        href: `/dsa/${topic.slug}/problems#prob-${prob.id}`,
      });
    }

    for (const code of topic.codeFiles) {
      items.push({
        title: code.filename,
        subtitle: `${topic.title} • ${code.language}`,
        category: "Code",
        href: `/dsa/${topic.slug}/code#code-${code.id}`,
      });
    }
  }

  for (const topic of sdTopics) {
    items.push({
      title: topic.title,
      subtitle: `System Design • ${topic.status}`,
      category: "System Design",
      href: `/system-design/${topic.slug}`,
    });
  }

  return items;
}
