export type TopicStatus = "Not Started" | "Learning" | "Needs Revision" | "Solid";

export const STATUS_MARKS: Record<TopicStatus, { char: string; cls: string; badgeCls: string }> = {
  Solid: { char: "■", cls: "text-[#0d9448]", badgeCls: "border-[#0d9448] text-[#0d9448]" },
  Learning: { char: "◧", cls: "text-[#ff4400]", badgeCls: "border-[#ff4400] text-[#ff4400]" },
  "Needs Revision": { char: "◩", cls: "text-amber-600", badgeCls: "border-amber-600 text-amber-700" },
  "Not Started": { char: "□", cls: "text-[#9c9a92]", badgeCls: "border-[#9c9a92] text-[#6e6d68]" },
};

export interface ActivityEvent {
  id: string;
  date: string; // YYYY-MM-DD
  type: "problem" | "notes" | "code" | "handwritten" | "topic";
  category: "dsa" | "system-design";
  topicSlug: string;
  topicTitle: string;
  title: string;
  href: string;
  weight: number;
  timestamp: string;
}

export interface HandwrittenNoteItem {
  id: string;
  url: string;
  caption?: string;
  addedAt: string;
}

export interface ProblemItem {
  id: string;
  title: string;
  url: string;
  difficulty: "Easy" | "Medium" | "Hard";
  pattern: string;
  status: "Solved" | "Revisit" | "Todo";
  dateSolved?: string;
  codeFileIds?: string[];
}

export interface CodeFileItem {
  id: string;
  filename: string;
  language: string;
  description?: string;
  code: string;
  updatedAt: string;
}

export interface BaseTopicFrontmatter {
  title: string;
  status: TopicStatus;
  lastPracticed: string;
  summary: string;
  order: number;
}

export interface DsaTopicSummary extends BaseTopicFrontmatter {
  slug: string;
  solvedCount: number;
  totalProblems: number;
  codeCount: number;
  handwrittenCount: number;
}

export interface DsaTopicDetail extends DsaTopicSummary {
  content: string;
  problems: ProblemItem[];
  codeFiles: CodeFileItem[];
  handwrittenNotes: HandwrittenNoteItem[];
}

export interface ResourceLink {
  label: string;
  url: string;
}

export interface SystemDesignFrontmatter extends BaseTopicFrontmatter {
  resources?: ResourceLink[];
  githubUrl?: string;
}

export interface SystemDesignTopicDetail extends SystemDesignFrontmatter {
  slug: string;
  content: string;
}

export interface SearchItem {
  title: string;
  subtitle: string;
  category: "DSA" | "Problem" | "Code" | "System Design";
  href: string;
}
