export type TopicStatus = "Not Started" | "Learning" | "Needs Revision" | "Solid";

export interface ActivityEvent {
  id: string;
  date: string; // YYYY-MM-DD
  type: "problem" | "notes" | "code" | "topic";
  category: "dsa" | "system-design";
  topicSlug: string;
  topicTitle: string;
  title: string;
  href: string;
  weight: number;
  timestamp: string;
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

export interface DsaTopicFrontmatter {
  title: string;
  status: TopicStatus;
  lastPracticed: string;
  summary: string;
  order: number;
}

export interface DsaTopicSummary extends DsaTopicFrontmatter {
  slug: string;
  solvedCount: number;
  totalProblems: number;
  codeCount: number;
}

export interface DsaTopicDetail extends DsaTopicSummary {
  content: string;
  problems: ProblemItem[];
  codeFiles: CodeFileItem[];
}

export interface ResourceLink {
  label: string;
  url: string;
}

export interface SystemDesignFrontmatter {
  title: string;
  status: TopicStatus;
  lastPracticed: string;
  summary: string;
  resources?: ResourceLink[];
  githubUrl?: string;
  order: number;
}

export interface SystemDesignTopicSummary extends SystemDesignFrontmatter {
  slug: string;
}

export interface SystemDesignTopicDetail extends SystemDesignTopicSummary {
  content: string;
}

export interface SidebarData {
  dsaTopics: DsaTopicSummary[];
  systemDesignTopics: SystemDesignTopicSummary[];
}

export interface SearchItem {
  id: string;
  title: string;
  subtitle: string;
  category: "DSA" | "Problem" | "Code" | "System Design";
  href: string;
}
