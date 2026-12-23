export type ManagementMode = 'repo' | 'self';

export type ProjectCategory = 'web' | 'backend' | 'tooling' | 'library' | 'docs';

export type ProjectStatus = 'active' | 'planning' | 'archived' | 'completed';

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';

export type TaskPriority = 'low' | 'medium' | 'high';

export type CommentKind = 'comment' | 'commit_note' | 'push_log' | 'decision';

export type NavTab = 'overview' | 'repos' | 'tasks' | 'activity' | 'diagrams';

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  category: ProjectCategory;
  mode: ManagementMode;
  status: ProjectStatus;
  repoOwner?: string;
  repoName?: string;
  repoUrl?: string;
  homepage?: string;
  branch?: string;
  language?: string;
  visibility?: 'public' | 'private';
  archived?: boolean;
  isFork?: boolean;
  stars?: number;
  forks?: number;
  openIssues?: number;
  topics?: string[];
  coverImage?: string;
  isFromGitHub?: boolean;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  projectId: string;
  title: string;
  notes: string;
  status: TaskStatus;
  priority: TaskPriority;
  mode: ManagementMode;
  branchName?: string;
  commitMessage?: string;
  issueNumber?: number;
  issueUrl?: string;
  dueDate?: string;
  updatedAt: string;
}

export interface ActivityEntry {
  id: string;
  projectId: string;
  taskId?: string;
  kind: CommentKind;
  body: string;
  mode: ManagementMode;
  pushState: 'local' | 'ready_cli' | 'pushed';
  gitCommand?: string;
  remoteUrl?: string;
  author: string;
  createdAt: string;
}

export interface GitHubProfile {
  login: string;
  name: string;
  avatarUrl: string;
  bio: string;
  publicRepos: number;
  followers?: number;
  htmlUrl: string;
  syncedAt: string;
}

export interface GitHubEventItem {
  id: string;
  type: string;
  repoFullName: string;
  summary: string;
  createdAt: string;
}

export interface GitHubRepoDetails {
  commits: Array<{ sha: string; message: string; author: string; date: string; url: string }>;
  branches: Array<{ name: string; protected: boolean; sha: string }>;
  issues: Array<{
    number: number;
    title: string;
    state: string;
    isPullRequest: boolean;
    url: string;
    comments: number;
    updatedAt: string;
  }>;
  comments: Array<{ id: string; author: string; body: string; url: string; updatedAt: string }>;
}

export interface GitHubRepoSummary {
  name: string;
  fullName: string;
  description: string;
  homepage: string;
  defaultBranch: string;
  license: string;
  sizeKb: number;
  stars: number;
  forks: number;
  openIssues: number;
  topics: string[];
  createdAt: string;
  pushedAt: string;
  readmeExcerpt: string;
  languages: Array<{ name: string; bytes: number; percent: number }>;
  detectedStack: Array<{ name: string; category: string }>;
  dependencies: Array<{ name: string; version: string }>;
  devDependencies: Array<{ name: string; version: string }>;
  scripts: Array<{ name: string; command: string }>;
  pythonPackages: string[];
  rootItems: Array<{ name: string; type: 'dir' | 'file'; size: number }>;
  recentCommits: Array<{ sha: string; message: string; author: string; date: string; url: string }>;
  contributors: Array<{ login: string; contributions: number; avatarUrl: string; url: string }>;
}

export type SvgLayerKind = 'rect' | 'circle' | 'line' | 'text';

export interface SvgLayerItem {
  id: string;
  name: string;
  visible: boolean;
  kind: SvgLayerKind;
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
  x2?: number;
  y2?: number;
  text?: string;
  fontSize?: number;
  fill: string;
  stroke: string;
  strokeWidth?: number;
  rx?: number;
}

export interface SvgDocument {
  id: string;
  title: string;
  projectId?: string;
  width: number;
  height: number;
  background: string;
  layers: SvgLayerItem[];
  importedSvg?: string;
  updatedAt: string;
}

export interface WorkspaceState {
  githubProfile: GitHubProfile | null;
  githubEvents: GitHubEventItem[];
  projects: ProjectItem[];
  tasks: TaskItem[];
  activity: ActivityEntry[];
  svgDocs: SvgDocument[];
  theme: 'light' | 'dark';
}
