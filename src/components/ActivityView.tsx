import { useState } from 'react';
import { Check, Copy, GitBranch, Send, Trash2, User } from 'lucide-react';
import type {
  ActivityEntry,
  CommentKind,
  GitHubEventItem,
  ManagementMode,
  ProjectItem,
} from '../types';
import { formatRelativeDate } from '../lib/workspaceData';

interface ActivityViewProps {
  projects: ProjectItem[];
  activity: ActivityEntry[];
  githubEvents: GitHubEventItem[];
  onPostActivity: (input: {
    projectId: string;
    body: string;
    kind: CommentKind;
    mode: ManagementMode;
    issueNumber?: number;
  }) => Promise<void>;
  onDeleteActivity: (id: string) => void;
}

export function ActivityView({
  projects,
  activity,
  githubEvents,
  onPostActivity,
  onDeleteActivity,
}: ActivityViewProps) {
  const [filterMode, setFilterMode] = useState<'all' | ManagementMode>('all');
  const [projectId, setProjectId] = useState(projects[0]?.id ?? '');
  const [kind, setKind] = useState<CommentKind>('comment');
  const [mode, setMode] = useState<ManagementMode>('repo');
  const [issueNumber, setIssueNumber] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const effectiveProjectId = projects.some((p) => p.id === projectId)
    ? projectId
    : (projects[0]?.id ?? '');

  const filtered = activity.filter((entry) =>
    filterMode === 'all' ? true : entry.mode === filterMode
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() || !effectiveProjectId) return;
    setSubmitting(true);
    try {
      await onPostActivity({
        projectId: effectiveProjectId,
        body: body.trim(),
        kind,
        mode,
        issueNumber: issueNumber ? Number(issueNumber) : undefined,
      });
      setBody('');
      setIssueNumber('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Comments &amp; Push Log
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Review every comment, issue action, commit note, and push command across your GitHub repositories.
        </p>
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={effectiveProjectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100"
            >
              {projects.length === 0 ? (
                <option value="">No projects yet</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
            </select>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as CommentKind)}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="comment">Comment</option>
              <option value="commit_note">Commit Note</option>
              <option value="push_log">Push Log</option>
              <option value="decision">Decision</option>
            </select>
            {mode === 'repo' && (
              <input
                type="number"
                min={1}
                value={issueNumber}
                onChange={(e) => setIssueNumber(e.target.value)}
                placeholder="Issue # (optional)"
                className="h-9 w-36 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100"
              />
            )}
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setMode('repo')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                mode === 'repo'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              Repository
            </button>
            <button
              type="button"
              onClick={() => setMode('self')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                mode === 'self'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              Handle Myself
            </button>
          </div>
        </div>

        <textarea
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Document progress, a commit summary, or a comment to push..."
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 resize-none"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || !body.trim() || projects.length === 0}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            {mode === 'repo' ? 'Post / Prepare Command' : 'Save Local Note'}
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 w-fit">
            {([
              ['all', 'All Entries'],
              ['repo', 'Repository'],
              ['self', 'Handle Myself'],
            ] as const).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFilterMode(val)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  filterMode === val
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
              No entries in this view yet.
            </div>
          ) : (
            <ul className="space-y-3">
              {filtered.map((entry) => {
                const project = projects.find((p) => p.id === entry.projectId);
                return (
                  <li
                    key={entry.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {project?.name ?? 'Workspace'}
                        </span>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span className="capitalize">{entry.kind.replace('_', ' ')}</span>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span>
                          {entry.pushState === 'pushed'
                            ? 'Pushed to GitHub'
                            : entry.pushState === 'ready_cli'
                              ? 'CLI command ready'
                              : 'Handled locally'}
                        </span>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span className="tabular-nums">{formatRelativeDate(entry.createdAt)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteActivity(entry.id)}
                        aria-label="Delete comment"
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                      {entry.body}
                    </p>

                    {entry.gitCommand && (
                      <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-950 px-3 py-2 text-xs font-mono text-slate-100">
                        <span className="truncate">{entry.gitCommand}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(entry.gitCommand!, entry.id)}
                          aria-label="Copy git command"
                          className="text-slate-300 hover:text-white shrink-0 cursor-pointer"
                        >
                          {copiedId === entry.id ? (
                            <Check className="h-4 w-4 text-emerald-400" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <aside className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Synced GitHub Events
            </h2>
          </div>
          {githubEvents.length === 0 ? (
            <p className="px-4 py-6 text-xs text-slate-500 dark:text-slate-400">
              Sync a GitHub username from the Overview tab to pull live public commits, issues, and comments here.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {githubEvents.map((ev) => (
                <li key={ev.id} className="px-4 py-3">
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    {ev.repoFullName} · {formatRelativeDate(ev.createdAt)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-800 dark:text-slate-200">{ev.summary}</p>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
