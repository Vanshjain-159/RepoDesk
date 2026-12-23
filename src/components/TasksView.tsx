import { useState } from 'react';
import {
  Check,
  Columns3,
  Copy,
  GitBranch,
  List,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import type {
  ManagementMode,
  ProjectItem,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types';
import { formatRelativeDate } from '../lib/workspaceData';

interface TasksViewProps {
  projects: ProjectItem[];
  tasks: TaskItem[];
  onAddTask: (input: {
    projectId: string;
    title: string;
    notes: string;
    priority: TaskPriority;
    mode: ManagementMode;
    branchName?: string;
    commitMessage?: string;
  }) => void;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => void;
  onToggleTaskMode: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
}

const COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'review', label: 'Review' },
  { id: 'done', label: 'Done' },
];

export function TasksView({
  projects,
  tasks,
  onAddTask,
  onUpdateTaskStatus,
  onToggleTaskMode,
  onDeleteTask,
}: TasksViewProps) {
  const [viewMode, setViewMode] = useState<'list' | 'board'>('board');
  const [modeFilter, setModeFilter] = useState<'all' | ManagementMode>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState(projects[0]?.id ?? '');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [mode, setMode] = useState<ManagementMode>('repo');
  const [branchName, setBranchName] = useState('');
  const [commitMessage, setCommitMessage] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const effectiveProjectId = projects.some((p) => p.id === projectId)
    ? projectId
    : (projects[0]?.id ?? '');

  const filtered = tasks.filter((task) => {
    if (modeFilter !== 'all' && task.mode !== modeFilter) return false;
    if (projectFilter !== 'all' && task.projectId !== projectFilter) return false;
    return true;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !effectiveProjectId) return;
    onAddTask({
      projectId: effectiveProjectId,
      title: title.trim(),
      notes: notes.trim(),
      priority,
      mode,
      branchName: mode === 'repo' ? branchName.trim() || 'main' : undefined,
      commitMessage: mode === 'repo' ? commitMessage.trim() || `feat: ${title.trim().toLowerCase()}` : undefined,
    });
    setTitle('');
    setNotes('');
    setBranchName('');
    setCommitMessage('');
    setShowAddForm(false);
  };

  const handleCopyCmd = (task: TaskItem) => {
    const cmd = `git checkout -b ${task.branchName || 'feat/update'} && git commit -am "${task.commitMessage || task.title}"`;
    navigator.clipboard.writeText(cmd).catch(() => {});
    setCopiedId(task.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Tasks
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track issues, features, and PR tasks across your GitHub repos. Keep drafts under Handle Myself or assign a branch and commit message.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          disabled={projects.length === 0}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 dark:bg-blue-600 px-4 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Task
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Create Task
            </h2>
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
                Assign to Repo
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

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Task title"
              className="h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
            />
            <select
              value={effectiveProjectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
            >
              <option value="low">Low priority</option>
              <option value="medium">Medium priority</option>
              <option value="high">High priority</option>
            </select>
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Acceptance criteria, reproduction steps, or implementation notes..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm resize-none"
          />

          {mode === 'repo' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                placeholder="Branch name (e.g. fix/auth-redirect)"
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs font-mono"
              />
              <input
                type="text"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder="Planned commit message"
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs font-mono"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 cursor-pointer"
            >
              Save Task
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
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
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  modeFilter === val
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            aria-label="Filter by repository"
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
          >
            <option value="all">All Repositories</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('board')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
              viewMode === 'board'
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                : 'text-slate-500'
            }`}
          >
            <Columns3 className="h-3.5 w-3.5" />
            Board
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
              viewMode === 'list'
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                : 'text-slate-500'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            List
          </button>
        </div>
      </div>

      {viewMode === 'board' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {COLUMNS.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col.id);
            return (
              <section
                key={col.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60 p-3 space-y-3 min-h-[240px]"
              >
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {col.label}
                  </h2>
                  <span className="font-mono text-xs tabular-nums text-slate-500">
                    {colTasks.length}
                  </span>
                </div>

                {colTasks.length === 0 ? (
                  <p className="px-1 py-6 text-center text-xs text-slate-400">No tasks here</p>
                ) : (
                  <div className="space-y-2.5">
                    {colTasks.map((task) => {
                      const project = projects.find((p) => p.id === task.projectId);
                      return (
                        <article
                          key={task.id}
                          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                              {task.title}
                            </p>
                            <button
                              type="button"
                              onClick={() => onDeleteTask(task.id)}
                              aria-label={`Delete ${task.title}`}
                              className="text-slate-400 hover:text-red-600 shrink-0 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {task.notes && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                              {task.notes}
                            </p>
                          )}

                          <p className="text-[11px] text-slate-500">
                            {project?.name ?? 'Repository'} · <span className="capitalize">{task.priority}</span>
                          </p>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() => onToggleTaskMode(task.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:text-blue-600 cursor-pointer"
                            >
                              {task.mode === 'repo' ? (
                                <GitBranch className="h-3 w-3 text-blue-600" />
                              ) : (
                                <User className="h-3 w-3 text-slate-500" />
                              )}
                              {task.mode === 'repo' ? 'Repo' : 'Self'}
                            </button>

                            <select
                              value={task.status}
                              onChange={(e) => onUpdateTaskStatus(task.id, e.target.value as TaskStatus)}
                              className="h-7 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 text-[11px]"
                            >
                              {COLUMNS.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {task.mode === 'repo' && task.branchName && (
                            <div className="flex items-center justify-between gap-2 rounded bg-slate-50 dark:bg-slate-800/60 px-2 py-1 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                              <span className="truncate">{task.branchName}</span>
                              <button
                                type="button"
                                onClick={() => handleCopyCmd(task)}
                                aria-label="Copy git command"
                                className="text-slate-400 hover:text-slate-900 dark:hover:text-white shrink-0 cursor-pointer"
                              >
                                {copiedId === task.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                              </button>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-5 py-3">Task</th>
                <th className="px-4 py-3">Repository</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3 text-right">Updated</th>
                <th className="px-5 py-3 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-sm text-slate-500">
                    No tasks match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((task) => {
                  const project = projects.find((p) => p.id === task.projectId);
                  return (
                    <tr key={task.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{task.title}</p>
                        {task.branchName && (
                          <p className="text-[11px] font-mono text-slate-500">{task.branchName}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {project?.name ?? 'Repository'}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onToggleTaskMode(task.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-blue-600 cursor-pointer"
                        >
                          {task.mode === 'repo' ? (
                            <GitBranch className="h-3.5 w-3.5 text-blue-600" />
                          ) : (
                            <User className="h-3.5 w-3.5 text-slate-500" />
                          )}
                          {task.mode === 'repo' ? 'Repository' : 'Handle Myself'}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={task.status}
                          onChange={(e) => onUpdateTaskStatus(task.id, e.target.value as TaskStatus)}
                          className="h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs"
                        >
                          {COLUMNS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 capitalize">
                        {task.priority}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500">
                        {formatRelativeDate(task.updatedAt)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label={`Delete ${task.title}`}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
