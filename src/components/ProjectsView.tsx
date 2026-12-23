import { useEffect, useState } from 'react';
import {
  Archive,
  Check,
  Copy,
  ExternalLink,
  FolderGit2,
  GitBranch,
  GitFork,
  LayoutGrid,
  List,
  Plus,
  Save,
  Search,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type {
  ActivityEntry,
  GitHubRepoDetails,
  ManagementMode,
  ProjectItem,
  TaskItem,
} from '../types';
import { formatRelativeDate } from '../lib/workspaceData';
import { RepoSummaryPanel } from './RepoSummaryPanel';

interface ProjectsViewProps {
  projects: ProjectItem[];
  tasks: TaskItem[];
  activity: ActivityEntry[];
  githubWriteEnabled: boolean;
  selectedProjectId: string | null;
  onSelectProject: (projectId: string | null) => void;
  onToggleMode: (projectId: string) => void;
  onUpdateRepo: (projectId: string, patch: { description?: string; homepage?: string; archived?: boolean }) => Promise<void>;
  onCreateIssue: (project: ProjectItem, title: string, body: string) => Promise<void>;
  onToggleIssueState: (project: ProjectItem, issueNumber: number, nextState: 'open' | 'closed') => Promise<void>;
  onDeleteProject: (projectId: string) => void;
  onOpenNewProject: () => void;
  onPostActivity: (input: {
    projectId: string;
    body: string;
    kind: 'comment' | 'commit_note';
    mode: ManagementMode;
    issueNumber?: number;
  }) => Promise<void>;
}

export function ProjectsView({
  projects,
  tasks,
  activity,
  githubWriteEnabled,
  selectedProjectId,
  onSelectProject,
  onToggleMode,
  onUpdateRepo,
  onCreateIssue,
  onToggleIssueState,
  onDeleteProject,
  onOpenNewProject,
  onPostActivity,
}: ProjectsViewProps) {
  const [search, setSearch] = useState('');
  const [langFilter, setLangFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<'all' | ManagementMode>('all');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [drawerTab, setDrawerTab] = useState<'summary' | 'overview' | 'issues' | 'commits' | 'settings'>('summary');

  const [repoDetails, setRepoDetails] = useState<GitHubRepoDetails | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [drawerComment, setDrawerComment] = useState('');
  const [drawerIssueNum, setDrawerIssueNum] = useState('');
  const [newIssueTitle, setNewIssueTitle] = useState('');
  const [newIssueBody, setNewIssueBody] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editHomepage, setEditHomepage] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) ?? null;

  useEffect(() => {
    setDrawerTab(selectedProject?.repoOwner && selectedProject?.repoName ? 'summary' : 'overview');
    setEditDescription(selectedProject?.description ?? '');
    setEditHomepage(selectedProject?.homepage ?? '');
    if (!selectedProject?.repoOwner || !selectedProject?.repoName) {
      setRepoDetails(null);
      return;
    }
    let cancelled = false;
    setLoadingDetails(true);
    fetch(
      `/api/github/repo-details?owner=${encodeURIComponent(selectedProject.repoOwner)}&repo=${encodeURIComponent(selectedProject.repoName)}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setRepoDetails(data);
      })
      .catch(() => {
        if (!cancelled) setRepoDetails(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingDetails(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedProject?.id, selectedProject?.repoOwner, selectedProject?.repoName]);

  const languages = Array.from(new Set(projects.map((p) => p.language).filter(Boolean) as string[])).sort();

  const filtered = projects.filter((project) => {
    if (langFilter !== 'all' && project.language !== langFilter) return false;
    if (modeFilter !== 'all' && project.mode !== modeFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = `${project.name} ${project.description} ${project.repoOwner ?? ''} ${project.repoName ?? ''} ${project.language ?? ''} ${(project.topics ?? []).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedCmd(id);
    setTimeout(() => setCopiedCmd(null), 1600);
  };

  const handleDrawerComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !drawerComment.trim()) return;
    await onPostActivity({
      projectId: selectedProject.id,
      body: drawerComment.trim(),
      kind: selectedProject.mode === 'repo' ? 'commit_note' : 'comment',
      mode: selectedProject.mode,
      issueNumber: drawerIssueNum ? Number(drawerIssueNum) : undefined,
    });
    setDrawerComment('');
    setDrawerIssueNum('');
  };

  const handleCreateIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !newIssueTitle.trim()) return;
    await onCreateIssue(selectedProject, newIssueTitle.trim(), newIssueBody.trim());
    setNewIssueTitle('');
    setNewIssueBody('');
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    setSavingMeta(true);
    try {
      await onUpdateRepo(selectedProject.id, {
        description: editDescription.trim(),
        homepage: editHomepage.trim(),
      });
    } finally {
      setSavingMeta(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Repositories
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Inspect branches, commits, and issues, edit repository details, push comments, or flip any repo into Handle Myself mode.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenNewProject}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 dark:bg-blue-600 px-4 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Repository
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {([
              ['all', 'All Modes'],
              ['repo', 'Repository'],
              ['self', 'Handle Myself'],
            ] as const).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setModeFilter(val)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  modeFilter === val
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value)}
            aria-label="Filter by language"
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="all">All Languages</option>
            {languages.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search repositories..."
              aria-label="Search repositories"
              className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`rounded-md p-1.5 transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`rounded-md p-1.5 transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            No repositories yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Sync your GitHub username on the Overview tab or create a new repository.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-xs font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Repository</th>
                <th className="px-4 py-3">Language</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3 text-right">Stars</th>
                <th className="px-4 py-3 text-right">Issues</th>
                <th className="px-4 py-3 text-right">Updated</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((project) => (
                <tr key={project.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => onSelectProject(project.id)}
                      className="flex items-center gap-1.5 text-left font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                    >
                      <FolderGit2 className="h-4 w-4 text-slate-400 shrink-0" />
                      <span>{project.name}</span>
                      {project.archived && (
                        <span className="text-[11px] font-normal text-amber-700 dark:text-amber-400">(archived)</span>
                      )}
                    </button>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-md">
                      {project.description}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                    {project.language || 'Code'}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                    {project.branch || 'main'}
                  </td>
                  <td className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => onToggleMode(project.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:text-blue-600 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {project.mode === 'repo' ? (
                        <GitBranch className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      ) : (
                        <User className="h-3.5 w-3.5 text-slate-500" />
                      )}
                      {project.mode === 'repo' ? 'Repository' : 'Handle Myself'}
                    </button>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                    {project.stars ?? 0}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                    {project.openIssues ?? 0}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {formatRelativeDate(project.updatedAt)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectProject(project.id)}
                        className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Manage
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(project.id)}
                        aria-label={`Remove ${project.name}`}
                        className="text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
          {filtered.map((project) => (
            <article
              key={project.id}
              className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
            >
              <button
                type="button"
                onClick={() => onSelectProject(project.id)}
                className="flex items-center gap-2 text-left text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 cursor-pointer"
              >
                <FolderGit2 className="h-4 w-4 text-slate-400 shrink-0" />
                <span className="truncate">{project.name}</span>
              </button>
              <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                {project.repoOwner ? `${project.repoOwner}/${project.repoName}` : project.branch || 'main'}
                {project.visibility ? ` · ${project.visibility}` : ''}
              </p>
              <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2 flex-1">
                {project.description}
              </p>
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span className="inline-flex items-center gap-3 font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3 w-3" /> {project.stars ?? 0}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <GitFork className="h-3 w-3" /> {project.forks ?? 0}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onSelectProject(project.id)}
                  className="font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Manage
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Repository Management Slide-Over Drawer */}
      {selectedProject && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-2xl flex-col bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-6 py-4">
              <div className="min-w-0">
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                  {selectedProject.repoOwner ? `${selectedProject.repoOwner}/${selectedProject.repoName}` : 'Local repo'}
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  {selectedProject.branch || 'main'}
                  {selectedProject.archived ? ' · archived' : ''}
                </p>
                <h2 className="mt-0.5 text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {selectedProject.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectProject(null)}
                aria-label="Close repository drawer"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Drawer Sub-tabs */}
            <div className="flex items-center gap-5 overflow-x-auto border-b border-slate-200 dark:border-slate-800 px-6 text-xs font-medium">
              {([
                ['summary', 'Summary'],
                ['overview', 'Overview'],
                ['issues', `Issues & PRs (${repoDetails?.issues.length ?? selectedProject.openIssues ?? 0})`],
                ['commits', 'Commits & Branches'],
                ['settings', 'Settings'],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDrawerTab(id)}
                  className={`py-3 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    drawerTab === id
                      ? 'border-blue-600 text-slate-900 dark:text-slate-50'
                      : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {drawerTab === 'summary' && (
                selectedProject.repoOwner && selectedProject.repoName ? (
                  <RepoSummaryPanel owner={selectedProject.repoOwner} repo={selectedProject.repoName} />
                ) : (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-5 text-xs text-slate-600 dark:text-slate-300">
                    Link a GitHub owner and repository name to inspect its languages, frameworks, packages, scripts, and structure live.
                  </div>
                )
              )}

              {drawerTab === 'overview' && (
                <>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {selectedProject.description}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4">
                    <div>
                      <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                        Handling mode: {selectedProject.mode === 'repo' ? 'Repository' : 'Handle Myself'}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {selectedProject.mode === 'repo'
                          ? 'Tracked with GitHub branches, issues, and push commands.'
                          : 'Kept as a local scratchpad without pushing to GitHub.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleMode(selectedProject.id)}
                      className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Switch to {selectedProject.mode === 'repo' ? 'Handle Myself' : 'Repository'}
                    </button>
                  </div>

                  {selectedProject.repoUrl && (
                    <a
                      href={selectedProject.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open repository on GitHub
                    </a>
                  )}

                  {/* Quick Clone Command */}
                  {selectedProject.repoOwner && selectedProject.repoName && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Clone Repository
                      </p>
                      {(() => {
                        const cmd = `git clone https://github.com/${selectedProject.repoOwner}/${selectedProject.repoName}.git`;
                        return (
                          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-950 px-3 py-2 text-xs font-mono text-slate-100">
                            <span className="truncate">{cmd}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(cmd, 'clone-cmd')}
                              className="text-slate-300 hover:text-white shrink-0 cursor-pointer"
                              aria-label="Copy clone command"
                            >
                              {copiedCmd === 'clone-cmd' ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Push Comment Form */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Push Comment or Commit Note
                    </h3>
                    <form onSubmit={handleDrawerComment} className="space-y-2">
                      {selectedProject.mode === 'repo' && (
                        <input
                          type="number"
                          min={1}
                          value={drawerIssueNum}
                          onChange={(e) => setDrawerIssueNum(e.target.value)}
                          placeholder="Issue or PR # (optional)"
                          className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
                        />
                      )}
                      <textarea
                        rows={2}
                        value={drawerComment}
                        onChange={(e) => setDrawerComment(e.target.value)}
                        placeholder={
                          selectedProject.mode === 'repo'
                            ? 'Write a comment or commit message...'
                            : 'Save a local note for this repo...'
                        }
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs resize-none"
                      />
                      <button
                        type="submit"
                        disabled={!drawerComment.trim()}
                        className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
                      >
                        {selectedProject.mode === 'repo'
                          ? githubWriteEnabled
                            ? 'Push to GitHub'
                            : 'Prepare Command'
                          : 'Save Locally'}
                      </button>
                    </form>

                    <ul className="space-y-2">
                      {activity
                        .filter((a) => a.projectId === selectedProject.id)
                        .map((entry) => (
                          <li key={entry.id} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 px-3.5 py-2.5 text-xs">
                            <p className="text-slate-800 dark:text-slate-200">{entry.body}</p>
                            <p className="mt-1 text-[11px] text-slate-500">
                              {entry.pushState === 'pushed' ? 'Pushed' : entry.pushState === 'ready_cli' ? 'CLI ready' : 'Local'} · {formatRelativeDate(entry.createdAt)}
                            </p>
                          </li>
                        ))}
                    </ul>
                  </div>

                  {/* Linked Tasks */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Linked Tasks ({tasks.filter((t) => t.projectId === selectedProject.id).length})
                    </h3>
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
                      {tasks.filter((t) => t.projectId === selectedProject.id).length === 0 ? (
                        <li className="px-3.5 py-4 text-xs text-slate-500">No tasks linked yet.</li>
                      ) : (
                        tasks
                          .filter((t) => t.projectId === selectedProject.id)
                          .map((t) => (
                            <li key={t.id} className="px-3.5 py-2.5 text-xs">
                              <p className="font-medium text-slate-900 dark:text-slate-100">{t.title}</p>
                              <p className="mt-0.5 text-[11px] text-slate-500 capitalize">
                                {t.status.replace('_', ' ')} · {t.mode === 'repo' ? 'Repository' : 'Handle Myself'}
                              </p>
                            </li>
                          ))
                      )}
                    </ul>
                  </div>
                </>
              )}

              {drawerTab === 'issues' && (
                <div className="space-y-5">
                  <form onSubmit={handleCreateIssueSubmit} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-2.5">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      New Issue
                    </h3>
                    <input
                      type="text"
                      required
                      value={newIssueTitle}
                      onChange={(e) => setNewIssueTitle(e.target.value)}
                      placeholder="Issue title"
                      className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
                    />
                    <textarea
                      rows={2}
                      value={newIssueBody}
                      onChange={(e) => setNewIssueBody(e.target.value)}
                      placeholder="Details or reproduction steps..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs resize-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500 cursor-pointer"
                    >
                      {githubWriteEnabled ? 'Create Issue on GitHub' : 'Prepare gh issue create'}
                    </button>
                  </form>

                  {loadingDetails ? (
                    <p className="text-xs text-slate-500">Loading issues and pull requests...</p>
                  ) : repoDetails && repoDetails.issues.length > 0 ? (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                      {repoDetails.issues.map((iss) => (
                        <li key={iss.number} className="flex items-start justify-between gap-3 px-4 py-3 text-xs">
                          <div className="min-w-0">
                            <a
                              href={iss.url}
                              target="_blank"
                              rel="noreferrer"
                              className="font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 hover:underline"
                            >
                              #{iss.number} {iss.title}
                            </a>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {iss.isPullRequest ? 'Pull Request' : 'Issue'} · {iss.comments} comments · {formatRelativeDate(iss.updatedAt)}
                            </p>
                          </div>
                          {!iss.isPullRequest && (
                            <button
                              type="button"
                              onClick={() => onToggleIssueState(selectedProject, iss.number, 'closed')}
                              className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {githubWriteEnabled ? 'Close' : 'gh close'}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500">No open issues or pull requests found.</p>
                  )}
                </div>
              )}

              {drawerTab === 'commits' && (
                <div className="space-y-5">
                  {loadingDetails ? (
                    <p className="text-xs text-slate-500">Loading branches and commits...</p>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          Branches ({repoDetails?.branches.length ?? 0})
                        </h3>
                        {repoDetails && repoDetails.branches.length > 0 ? (
                          <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                            {repoDetails.branches.map((b) => (
                              <li key={b.name} className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs">
                                <span className="font-mono text-slate-800 dark:text-slate-200">{b.name}</span>
                                <span className="font-mono text-[11px] text-slate-500">
                                  {b.sha} {b.protected ? '· protected' : ''}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-slate-500">Sync a public GitHub repository to view its branches.</p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          Recent Commits ({repoDetails?.commits.length ?? 0})
                        </h3>
                        {repoDetails && repoDetails.commits.length > 0 ? (
                          <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                            {repoDetails.commits.map((c) => (
                              <li key={c.sha} className="px-4 py-3 text-xs">
                                <a
                                  href={c.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 hover:underline"
                                >
                                  {c.message}
                                </a>
                                <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                                  {c.sha} · {c.author} · {formatRelativeDate(c.date)}
                                </p>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-slate-500">No commits loaded yet.</p>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {drawerTab === 'settings' && (
                <div className="space-y-6">
                  <form onSubmit={handleSaveMeta} className="space-y-3">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Edit Repository Metadata
                    </h3>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Description</label>
                      <textarea
                        rows={3}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs resize-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Homepage URL</label>
                      <input
                        type="text"
                        value={editHomepage}
                        onChange={(e) => setEditHomepage(e.target.value)}
                        placeholder="https://example.com"
                        className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingMeta}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {savingMeta ? 'Saving...' : githubWriteEnabled ? 'Update on GitHub' : 'Save & Generate gh repo edit'}
                    </button>
                  </form>

                  <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/20 p-4 space-y-2">
                    <p className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                      Archive Repository
                    </p>
                    <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                      Mark this repository as archived or generate the archive command for GitHub CLI.
                    </p>
                    <button
                      type="button"
                      onClick={() => onUpdateRepo(selectedProject.id, { archived: true })}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-50 cursor-pointer"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      {githubWriteEnabled ? 'Archive on GitHub' : 'Mark Archived & Copy Command'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
