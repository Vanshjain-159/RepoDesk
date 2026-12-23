import { useEffect, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import type {
  ActivityEntry,
  CommentKind,
  ManagementMode,
  NavTab,
  ProjectItem,
  SvgDocument,
  TaskItem,
  TaskPriority,
  TaskStatus,
  WorkspaceState,
} from './types';
import {
  createId,
  createStarterWorkspace,
  sanitizeLoadedWorkspace,
} from './lib/workspaceData';
import { OverviewView } from './components/OverviewView';
import { ProjectsView } from './components/ProjectsView';
import { TasksView } from './components/TasksView';
import { ActivityView } from './components/ActivityView';
import { LayersStudioView } from './components/LayersStudioView';
import { NewProjectModal } from './components/NewProjectModal';

const STORAGE_KEY = 'repodesk_github_workspace_v2';

const NAV_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'repos', label: 'Repositories' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'activity', label: 'Activity' },
  { id: 'diagrams', label: 'Diagrams' },
];

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return sanitizeLoadedWorkspace(JSON.parse(saved) as WorkspaceState);
      }
    } catch {
      // Ignore corrupt local storage
    }
    return createStarterWorkspace();
  });

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [showNewProject, setShowNewProject] = useState(false);
  const [githubWriteEnabled, setGithubWriteEnabled] = useState(false);
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (workspace.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [workspace.theme]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/api/health').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/workspace').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ])
      .then(([health, payload]) => {
        if (cancelled) return;
        if (health && typeof health.githubWriteEnabled === 'boolean') {
          setGithubWriteEnabled(health.githubWriteEnabled);
        }
        if (payload?.exists && payload.data) {
          setWorkspace(sanitizeLoadedWorkspace(payload.data as WorkspaceState));
        }
      })
      .finally(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Ignore quota errors
    }
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      fetch('/api/workspace', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(workspace),
      }).catch(() => {});
    }, 500);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [workspace, hydrated]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleSyncGitHub = async (username: string) => {
    setSyncLoading(true);
    setSyncError(null);
    try {
      const res = await fetch(`/api/github/sync?username=${encodeURIComponent(username)}`);
      const data = await res.json();
      if (!res.ok) {
        setSyncError(data?.error || 'Could not sync GitHub repositories.');
        return;
      }

      const incomingRepos = (data.repos ?? []) as Array<{
        id: string;
        name: string;
        description: string;
        repoOwner: string;
        repoName: string;
        repoUrl: string;
        homepage?: string;
        branch: string;
        language: string;
        visibility: 'public' | 'private';
        archived?: boolean;
        isFork?: boolean;
        stars: number;
        forks: number;
        openIssues: number;
        topics?: string[];
        updatedAt: string;
      }>;

      setWorkspace((prev) => {
        const existingById = new Map(prev.projects.map((p) => [p.id, p]));
        const syncedProjects: ProjectItem[] = incomingRepos.map((repo) => {
          const existing = existingById.get(repo.id);
          return {
            id: repo.id,
            name: repo.name,
            description: repo.description,
            category: existing?.category ?? 'web',
            mode: existing?.mode ?? 'repo',
            status: repo.archived ? 'archived' : existing?.status ?? 'active',
            repoOwner: repo.repoOwner,
            repoName: repo.repoName,
            repoUrl: repo.repoUrl,
            homepage: repo.homepage,
            branch: repo.branch,
            language: repo.language,
            visibility: repo.visibility,
            archived: repo.archived,
            isFork: repo.isFork,
            stars: repo.stars,
            forks: repo.forks,
            openIssues: repo.openIssues,
            topics: repo.topics,
            isFromGitHub: true,
            updatedAt: repo.updatedAt,
          };
        });

        const syncedByName = new Map(
          syncedProjects.map((p) => [p.name.trim().toLowerCase(), p.id])
        );
        const remapIds = new Map<string, string>();
        const localRepos = prev.projects.filter((p) => {
          if (p.isFromGitHub) return false;
          const matchId = syncedByName.get(p.name.trim().toLowerCase());
          if (matchId) {
            remapIds.set(p.id, matchId);
            return false;
          }
          return true;
        });
        const mergedTasks =
          remapIds.size > 0
            ? prev.tasks.map((t) =>
                remapIds.has(t.projectId) ? { ...t, projectId: remapIds.get(t.projectId)! } : t
              )
            : prev.tasks;
        const mergedActivity =
          remapIds.size > 0
            ? prev.activity.map((a) =>
                remapIds.has(a.projectId) ? { ...a, projectId: remapIds.get(a.projectId)! } : a
              )
            : prev.activity;

        return {
          ...prev,
          githubProfile: data.profile,
          githubEvents: data.events ?? [],
          projects: [...syncedProjects, ...localRepos],
          tasks: mergedTasks,
          activity: mergedActivity,
        };
      });

      showToast(`Synced ${incomingRepos.length} repositories from @${data.profile.login}`);
    } catch {
      setSyncError('Network error while connecting to GitHub.');
    } finally {
      setSyncLoading(false);
    }
  };

  const handleCreateProject = (project: ProjectItem, cliCommand?: string, createdOnGitHub?: boolean) => {
    setWorkspace((prev) => ({
      ...prev,
      projects: [project, ...prev.projects],
      activity: cliCommand
        ? [
            {
              id: createId('act'),
              projectId: project.id,
              kind: 'push_log',
              body: createdOnGitHub
                ? `Created repository "${project.name}" on GitHub.`
                : `Prepared repository "${project.name}". Run the command below to create it on GitHub.`,
              mode: 'repo',
              pushState: createdOnGitHub ? 'pushed' : 'ready_cli',
              gitCommand: cliCommand,
              author: 'You',
              createdAt: new Date().toISOString(),
            },
            ...prev.activity,
          ]
        : prev.activity,
    }));
    if (createdOnGitHub) {
      showToast(`Created "${project.name}" on GitHub`);
    } else if (cliCommand) {
      showToast(`Added "${project.name}" with ready gh repo create command`);
    } else {
      showToast(`Added "${project.name}"`);
    }
  };

  const handleUpdateRepo = async (
    projectId: string,
    patch: { description?: string; homepage?: string; archived?: boolean }
  ) => {
    const target = workspace.projects.find((p) => p.id === projectId);
    if (!target) return;

    let pushState: ActivityEntry['pushState'] = 'local';
    let gitCommand: string | undefined;

    if (target.repoOwner && target.repoName) {
      try {
        const res = await fetch(
          `/api/github/repos/${encodeURIComponent(target.repoOwner)}/${encodeURIComponent(target.repoName)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patch),
          }
        );
        const data = await res.json();
        pushState = data?.updated ? 'pushed' : 'ready_cli';
        gitCommand = data?.cliCommand;
      } catch {
        pushState = 'ready_cli';
      }
    }

    setWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              description: patch.description ?? p.description,
              homepage: patch.homepage ?? p.homepage,
              archived: patch.archived ?? p.archived,
              status: patch.archived ? 'archived' : p.status,
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
      activity: gitCommand
        ? [
            {
              id: createId('act'),
              projectId,
              kind: 'push_log',
              body: patch.archived
                ? `Archived repository ${target.name}.`
                : `Updated repository metadata for ${target.name}.`,
              mode: 'repo',
              pushState,
              gitCommand,
              author: 'You',
              createdAt: new Date().toISOString(),
            },
            ...prev.activity,
          ]
        : prev.activity,
    }));

    showToast(
      pushState === 'pushed'
        ? 'Repository updated on GitHub'
        : 'Updated locally & saved gh repo command in Activity'
    );
  };

  const handleCreateIssue = async (project: ProjectItem, title: string, body: string) => {
    try {
      const res = await fetch('/api/github/issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          owner: project.repoOwner ?? '',
          repo: project.repoName ?? '',
          title,
          body,
        }),
      });
      const data = await res.json();
      const pushed = Boolean(data?.created);

      setWorkspace((prev) => ({
        ...prev,
        tasks: [
          {
            id: createId('task'),
            projectId: project.id,
            title,
            notes: body,
            status: 'todo',
            priority: 'medium',
            mode: 'repo',
            issueNumber: data?.issueNumber,
            issueUrl: data?.url,
            updatedAt: new Date().toISOString(),
          },
          ...prev.tasks,
        ],
        activity: [
          {
            id: createId('act'),
            projectId: project.id,
            kind: 'push_log',
            body: pushed ? `Created issue #${data.issueNumber}: ${title}` : `Prepared issue: ${title}`,
            mode: 'repo',
            pushState: pushed ? 'pushed' : 'ready_cli',
            gitCommand: data?.cliCommand,
            remoteUrl: data?.url,
            author: 'You',
            createdAt: new Date().toISOString(),
          },
          ...prev.activity,
        ],
      }));
      showToast(pushed ? `Created issue #${data.issueNumber} on GitHub` : 'Saved task & gh issue create command');
    } catch {
      showToast('Failed to create issue');
    }
  };

  const handleToggleIssueState = async (
    project: ProjectItem,
    issueNumber: number,
    nextState: 'open' | 'closed'
  ) => {
    if (!project.repoOwner || !project.repoName) return;
    try {
      const res = await fetch(
        `/api/github/issues/${encodeURIComponent(project.repoOwner)}/${encodeURIComponent(project.repoName)}/${issueNumber}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ state: nextState }),
        }
      );
      const data = await res.json();
      const pushed = Boolean(data?.updated);
      setWorkspace((prev) => ({
        ...prev,
        activity: [
          {
            id: createId('act'),
            projectId: project.id,
            kind: 'push_log',
            body: pushed
              ? `Set issue #${issueNumber} to ${nextState} on GitHub.`
              : `Prepared command to ${nextState === 'closed' ? 'close' : 'reopen'} issue #${issueNumber}.`,
            mode: 'repo',
            pushState: pushed ? 'pushed' : 'ready_cli',
            gitCommand: data?.cliCommand,
            author: 'You',
            createdAt: new Date().toISOString(),
          },
          ...prev.activity,
        ],
      }));
      showToast(pushed ? `Issue #${issueNumber} ${nextState}` : `Saved gh issue ${nextState} command in Activity`);
    } catch {
      showToast('Failed to update issue');
    }
  };

  const handleToggleProjectMode = (projectId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId ? { ...p, mode: p.mode === 'repo' ? 'self' : 'repo', updatedAt: new Date().toISOString() } : p
      ),
    }));
  };

  const handleDeleteProject = (projectId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== projectId),
      tasks: prev.tasks.filter((t) => t.projectId !== projectId),
      activity: prev.activity.filter((a) => a.projectId !== projectId),
    }));
    if (selectedProjectId === projectId) setSelectedProjectId(null);
    showToast('Repository removed from workspace');
  };

  const handleAddTask = (input: {
    projectId: string;
    title: string;
    notes: string;
    priority: TaskPriority;
    mode: ManagementMode;
    branchName?: string;
    commitMessage?: string;
  }) => {
    const newTask: TaskItem = {
      id: createId('task'),
      projectId: input.projectId,
      title: input.title,
      notes: input.notes,
      status: 'todo',
      priority: input.priority,
      mode: input.mode,
      branchName: input.branchName,
      commitMessage: input.commitMessage,
      updatedAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
    showToast(`Task added (${input.mode === 'repo' ? 'Repository' : 'Handle Myself'})`);
  };

  const handleUpdateTaskStatus = (taskId: string, status: TaskStatus) => {
    setWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status, updatedAt: new Date().toISOString() } : t)),
    }));
  };

  const handleToggleTaskDone = (taskId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, status: t.status === 'done' ? 'todo' : 'done', updatedAt: new Date().toISOString() } : t
      ),
    }));
  };

  const handleToggleTaskMode = (taskId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              mode: t.mode === 'repo' ? 'self' : 'repo',
              branchName: t.mode === 'self' ? t.branchName || 'main' : t.branchName,
              updatedAt: new Date().toISOString(),
            }
          : t
      ),
    }));
  };

  const handleDeleteTask = (taskId: string) => {
    setWorkspace((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== taskId) }));
  };

  const handlePostActivity = async (input: {
    projectId: string;
    body: string;
    kind: CommentKind;
    mode: ManagementMode;
    issueNumber?: number;
  }) => {
    const project = workspace.projects.find((p) => p.id === input.projectId);
    let pushState: ActivityEntry['pushState'] = 'local';
    let gitCommand: string | undefined;
    let remoteUrl: string | undefined;

    if (input.mode === 'repo') {
      try {
        const res = await fetch('/api/github/push-comment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            owner: project?.repoOwner ?? '',
            repo: project?.repoName ?? '',
            branch: project?.branch ?? 'main',
            issueNumber: input.issueNumber,
            body: input.body,
          }),
        });
        const data = await res.json();
        if (data?.pushed) {
          pushState = 'pushed';
          remoteUrl = data.remoteUrl;
          showToast('Comment pushed directly to GitHub');
        } else {
          pushState = 'ready_cli';
          gitCommand = data?.cliCommand;
          showToast('Saved with copyable git / gh command');
        }
      } catch {
        pushState = 'ready_cli';
        gitCommand = `git commit -am "${input.body.replace(/"/g, '\\"')}"`;
        showToast('Saved locally with draft git command');
      }
    } else {
      showToast('Saved locally under Handle Myself');
    }

    const entry: ActivityEntry = {
      id: createId('act'),
      projectId: input.projectId,
      kind: input.kind,
      body: input.body,
      mode: input.mode,
      pushState,
      gitCommand,
      remoteUrl,
      author: 'You',
      createdAt: new Date().toISOString(),
    };

    setWorkspace((prev) => ({ ...prev, activity: [entry, ...prev.activity] }));
  };

  const handleDeleteActivity = (id: string) => {
    setWorkspace((prev) => ({ ...prev, activity: prev.activity.filter((a) => a.id !== id) }));
  };

  const handleChangeDocs = (svgDocs: SvgDocument[]) => {
    setWorkspace((prev) => ({ ...prev, svgDocs }));
  };

  const handleOpenRepoFromOverview = (projectId: string) => {
    setSelectedProjectId(projectId);
    setActiveTab('repos');
  };

  const handleToggleTheme = () => {
    setWorkspace((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-40 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            RepoDesk
          </button>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6 text-sm font-medium">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'border-blue-600 text-slate-900 dark:text-slate-50'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setShowNewProject(true)}
            className="rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            New Repository
          </button>
        </div>
      </header>

      <div className="md:hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-x-auto">
        <nav className="flex items-center gap-5 px-4 py-2.5 text-xs font-medium">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`whitespace-nowrap shrink-0 pb-1 border-b-2 cursor-pointer ${
                activeTab === item.id
                  ? 'border-blue-600 text-slate-900 dark:text-slate-50'
                  : 'border-transparent text-slate-500 dark:text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {activeTab === 'overview' && (
          <OverviewView
            projects={workspace.projects}
            tasks={workspace.tasks}
            activity={workspace.activity}
            githubProfile={workspace.githubProfile}
            githubEvents={workspace.githubEvents}
            githubWriteEnabled={githubWriteEnabled}
            syncLoading={syncLoading}
            syncError={syncError}
            onSyncGitHub={handleSyncGitHub}
            onPostActivity={handlePostActivity}
            onToggleTaskDone={handleToggleTaskDone}
            onToggleProjectMode={handleToggleProjectMode}
            onSelectProject={handleOpenRepoFromOverview}
            onNavigate={setActiveTab}
            onOpenNewRepo={() => setShowNewProject(true)}
          />
        )}

        {activeTab === 'repos' && (
          <ProjectsView
            projects={workspace.projects}
            tasks={workspace.tasks}
            activity={workspace.activity}
            githubWriteEnabled={githubWriteEnabled}
            selectedProjectId={selectedProjectId}
            onSelectProject={setSelectedProjectId}
            onToggleMode={handleToggleProjectMode}
            onUpdateRepo={handleUpdateRepo}
            onCreateIssue={handleCreateIssue}
            onToggleIssueState={handleToggleIssueState}
            onDeleteProject={handleDeleteProject}
            onOpenNewProject={() => setShowNewProject(true)}
            onPostActivity={handlePostActivity}
          />
        )}

        {activeTab === 'tasks' && (
          <TasksView
            projects={workspace.projects}
            tasks={workspace.tasks}
            onAddTask={handleAddTask}
            onUpdateTaskStatus={handleUpdateTaskStatus}
            onToggleTaskMode={handleToggleTaskMode}
            onDeleteTask={handleDeleteTask}
          />
        )}

        {activeTab === 'activity' && (
          <ActivityView
            projects={workspace.projects}
            activity={workspace.activity}
            githubEvents={workspace.githubEvents}
            onPostActivity={handlePostActivity}
            onDeleteActivity={handleDeleteActivity}
          />
        )}

        {activeTab === 'diagrams' && (
          <LayersStudioView docs={workspace.svgDocs} onChangeDocs={handleChangeDocs} />
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 text-xs text-slate-500 dark:text-slate-400 sm:px-6 lg:px-8">
          <p>RepoDesk · Manage your GitHub repositories, branches, issues, tasks, and comments.</p>
          <button
            type="button"
            onClick={handleToggleTheme}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {workspace.theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5" />
                Light theme
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" />
                Dark theme
              </>
            )}
          </button>
        </div>
      </footer>

      {showNewProject && (
        <NewProjectModal
          githubWriteEnabled={githubWriteEnabled}
          defaultOwner={workspace.githubProfile?.login}
          onClose={() => setShowNewProject(false)}
          onCreate={handleCreateProject}
        />
      )}

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
