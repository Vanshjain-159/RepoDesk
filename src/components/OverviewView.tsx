import { useState } from 'react';
import {
  ArrowRight,
  FolderGit2,
  GitBranch,
  GitFork,
  Plus,
  RefreshCw,
  Send,
  Star,
  User,
} from 'lucide-react';
import type {
  ActivityEntry,
  CommentKind,
  GitHubEventItem,
  GitHubProfile,
  ManagementMode,
  NavTab,
  ProjectItem,
  TaskItem,
} from '../types';
import { COVER_IMAGES, formatRelativeDate } from '../lib/workspaceData';

interface OverviewViewProps {
  projects: ProjectItem[];
  tasks: TaskItem[];
  activity: ActivityEntry[];
  githubProfile: GitHubProfile | null;
  githubEvents: GitHubEventItem[];
  githubWriteEnabled: boolean;
  syncLoading: boolean;
  syncError: string | null;
  onSyncGitHub: (username: string) => void;
  onPostActivity: (input: {
    projectId: string;
    body: string;
    kind: CommentKind;
    mode: ManagementMode;
  }) => Promise<void>;
  onToggleTaskDone: (taskId: string) => void;
  onToggleProjectMode: (projectId: string) => void;
  onSelectProject: (projectId: string) => void;
  onNavigate: (tab: NavTab) => void;
  onOpenNewRepo: () => void;
}

export function OverviewView({
  projects,
  tasks,
  activity,
  githubProfile,
  githubEvents,
  githubWriteEnabled,
  syncLoading,
  syncError,
  onSyncGitHub,
  onPostActivity,
  onToggleTaskDone,
  onToggleProjectMode,
  onSelectProject,
  onNavigate,
  onOpenNewRepo,
}: OverviewViewProps) {
  const [ghUsername, setGhUsername] = useState(githubProfile?.login ?? '');
  const [composerBody, setComposerBody] = useState('');
  const [composerProjectId, setComposerProjectId] = useState(projects[0]?.id ?? '');
  const [composerKind, setComposerKind] = useState<CommentKind>('comment');
  const [composerMode, setComposerMode] = useState<ManagementMode>('repo');
  const [posting, setPosting] = useState(false);

  const effectiveProjectId = projects.some((p) => p.id === composerProjectId)
    ? composerProjectId
    : (projects[0]?.id ?? '');

  const repoProjects = projects.filter((p) => p.mode === 'repo');
  const selfProjects = projects.filter((p) => p.mode === 'self');
  const totalStars = projects.reduce((sum, p) => sum + (p.stars ?? 0), 0);
  const totalOpenIssues = projects.reduce((sum, p) => sum + (p.openIssues ?? 0), 0);
  const openTasks = tasks.filter((t) => t.status !== 'done');
  const doneTasks = tasks.filter((t) => t.status === 'done');

  const handleSubmitUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composerBody.trim() || !effectiveProjectId) return;
    setPosting(true);
    try {
      await onPostActivity({
        projectId: effectiveProjectId,
        body: composerBody.trim(),
        kind: composerKind,
        mode: composerMode,
      });
      setComposerBody('');
    } finally {
      setPosting(false);
    }
  };

  const handleSyncSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ghUsername.trim()) return;
    onSyncGitHub(ghUsername.trim());
  };

  const topRepos = [...projects]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Header & GitHub Sync */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            Your GitHub repositories, in one overview
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Sync your GitHub account to track repositories, branches, issues, pull requests, and comments. For every task or update, choose whether to push to a repo or handle it yourself.
          </p>
        </div>

        <form onSubmit={handleSyncSubmit} className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            type="text"
            value={ghUsername}
            onChange={(e) => setGhUsername(e.target.value)}
            placeholder="GitHub username"
            aria-label="GitHub username"
            className="h-10 w-52 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={syncLoading || !ghUsername.trim()}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 dark:bg-blue-600 px-4 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${syncLoading ? 'animate-spin' : ''}`} />
            {syncLoading ? 'Syncing...' : 'Sync GitHub'}
          </button>
        </form>
      </div>

      {syncError && (
        <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {syncError}
        </div>
      )}

      {githubProfile && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            {githubProfile.avatarUrl && (
              <img
                src={githubProfile.avatarUrl}
                alt={githubProfile.name}
                referrerPolicy="no-referrer"
                className="h-10 w-10 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
              />
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {githubProfile.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                @{githubProfile.login}
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span className="tabular-nums">{githubProfile.publicRepos}</span> public repos
                <span aria-hidden="true" className="mx-1.5">·</span>
                Synced {formatRelativeDate(githubProfile.syncedAt)}
                <span aria-hidden="true" className="mx-1.5">·</span>
                {githubWriteEnabled
                  ? 'Private repos & direct push enabled'
                  : 'Public repos only (set GITHUB_TOKEN in Secrets for private repos)'}
              </p>
            </div>
          </div>
          <a
            href={githubProfile.htmlUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            Open on GitHub
          </a>
        </div>
      )}

      {!githubProfile && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/60 dark:bg-blue-950/20 px-5 py-3 text-xs text-blue-900 dark:text-blue-200">
          <p>
            Not synced with GitHub yet — enter your GitHub username above and click <strong>Sync GitHub</strong> to import all your repositories automatically.
          </p>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 dark:border-slate-800 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900 rounded-xl border">
        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Repositories</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-slate-50 font-mono tabular-nums">
            {projects.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">{repoProjects.length}</span> tracked in repo
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span className="tabular-nums">{selfProjects.length}</span> self-handled
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open GitHub Issues</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-slate-50 font-mono tabular-nums">
            {totalOpenIssues}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">{totalStars}</span> total stars
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Tasks</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-slate-50 font-mono tabular-nums">
            {openTasks.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">{doneTasks.length}</span> completed
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Comments &amp; Pushes</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-slate-50 font-mono tabular-nums">
            {activity.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">
              {activity.filter((a) => a.pushState === 'pushed' || a.pushState === 'ready_cli').length}
            </span>{' '}
            repo-tracked
          </p>
        </div>
      </div>

      {projects.length === 0 ? (
        <section className="grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 items-stretch">
          <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
              Connect your GitHub account to load your repositories
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-lg">
              Enter your GitHub username above to import your public repositories, branches, open issues, pull requests, and recent commit activity—or create a new repository directly in your workspace.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenNewRepo}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                New Repository
              </button>
              <button
                type="button"
                onClick={() => onNavigate('diagrams')}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Open Architecture Diagrams
              </button>
            </div>
          </div>
          <div className="lg:col-span-5 relative min-h-[220px] bg-slate-100 dark:bg-slate-800">
            <img
              src={COVER_IMAGES.desk}
              alt="Clean software developer workstation"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        </section>
      ) : (
        <>
          {/* Recently Updated Repositories */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recently Updated Repositories
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('repos')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Manage all repositories
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
              {topRepos.map((repo) => (
                <article
                  key={repo.id}
                  className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectProject(repo.id)}
                        className="flex items-center gap-1.5 text-left text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 truncate cursor-pointer"
                      >
                        <FolderGit2 className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="truncate">{repo.name}</span>
                      </button>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                        {repo.repoOwner ? `${repo.repoOwner}/${repo.repoName}` : repo.branch || 'main'}
                        {repo.visibility ? ` · ${repo.visibility}` : ''}
                      </p>
                    </div>
                  </div>

                  <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2 flex-1">
                    {repo.description}
                  </p>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <div className="flex items-center gap-3 font-mono tabular-nums">
                      <span>{repo.language || 'Code'}</span>
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3 w-3" />
                        {repo.stars ?? 0}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <GitFork className="h-3 w-3" />
                        {repo.forks ?? 0}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectProject(repo.id)}
                        className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Summary
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleProjectMode(repo.id)}
                        className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {repo.mode === 'repo' ? 'Handle Myself' : 'Repo Mode'}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Main 2-Column Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-6">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Push a comment or commit note
                  </h2>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                    <button
                      type="button"
                      onClick={() => setComposerMode('repo')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                        composerMode === 'repo'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <GitBranch className="h-3.5 w-3.5" />
                      Repository
                    </button>
                    <button
                      type="button"
                      onClick={() => setComposerMode('self')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                        composerMode === 'self'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <User className="h-3.5 w-3.5" />
                      Handle Myself
                    </button>
                  </div>
                </div>

                <form onSubmit={handleSubmitUpdate} className="mt-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={effectiveProjectId}
                      onChange={(e) => setComposerProjectId(e.target.value)}
                      className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={composerKind}
                      onChange={(e) => setComposerKind(e.target.value as CommentKind)}
                      className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100"
                    >
                      <option value="comment">Issue / PR Comment</option>
                      <option value="commit_note">Commit Message</option>
                      <option value="decision">Architecture Decision</option>
                    </select>
                  </div>

                  <textarea
                    value={composerBody}
                    onChange={(e) => setComposerBody(e.target.value)}
                    rows={3}
                    placeholder={
                      composerMode === 'repo'
                        ? 'Write a comment or commit message to push to GitHub or copy as git/gh command...'
                        : 'Save a private note locally under Handle Myself...'
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm resize-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {composerMode === 'repo'
                        ? githubWriteEnabled
                          ? 'Will push directly to GitHub.'
                          : 'Generates a ready-to-run git / gh CLI command.'
                        : 'Kept locally without touching any repository.'}
                    </span>
                    <button
                      type="submit"
                      disabled={posting || !composerBody.trim()}
                      className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {composerMode === 'repo'
                        ? githubWriteEnabled
                          ? 'Push to GitHub'
                          : 'Prepare Command'
                        : 'Save Locally'}
                    </button>
                  </div>
                </form>
              </section>

              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Recent Comments &amp; Push Log
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('activity')}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    See all
                  </button>
                </div>

                {activity.length === 0 ? (
                  <p className="px-5 py-8 text-sm text-slate-500 dark:text-slate-400 text-center">
                    No comments logged yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activity.slice(0, 5).map((item) => {
                      const project = projects.find((p) => p.id === item.projectId);
                      return (
                        <li key={item.id} className="px-5 py-4 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {project?.name ?? 'Repository'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{item.kind.replace('_', ' ')}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {item.pushState === 'pushed'
                                ? 'Pushed'
                                : item.pushState === 'ready_cli'
                                  ? 'CLI ready'
                                  : 'Local'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{formatRelativeDate(item.createdAt)}</span>
                          </div>
                          <p className="text-sm text-slate-700 dark:text-slate-300">{item.body}</p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Open Tasks
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('tasks')}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Manage tasks
                  </button>
                </div>

                {openTasks.length === 0 ? (
                  <p className="px-5 py-8 text-sm text-slate-500 dark:text-slate-400 text-center">
                    No open tasks yet. Add tasks from the Tasks tab.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {openTasks.slice(0, 6).map((task) => {
                      const project = projects.find((p) => p.id === task.projectId);
                      return (
                        <li
                          key={task.id}
                          className="flex items-start gap-3 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <input
                            type="checkbox"
                            checked={task.status === 'done'}
                            onChange={() => onToggleTaskDone(task.id)}
                            aria-label={`Mark ${task.title} done`}
                            className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 cursor-pointer"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                              {task.title}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {project?.name ?? 'Repo'}
                              <span aria-hidden="true" className="mx-1.5">·</span>
                              <span>{task.mode === 'repo' ? 'Repository' : 'Handle Myself'}</span>
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {githubEvents.length > 0 && (
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Live GitHub Events
                    </h2>
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {githubEvents.length} recent
                    </span>
                  </div>
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {githubEvents.slice(0, 6).map((ev) => (
                      <li key={ev.id} className="px-5 py-3">
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          {ev.repoFullName} · {formatRelativeDate(ev.createdAt)}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-800 dark:text-slate-200 line-clamp-2">
                          {ev.summary}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
