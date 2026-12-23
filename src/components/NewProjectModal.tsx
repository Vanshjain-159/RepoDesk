import { useState } from 'react';
import { GitBranch, User, X } from 'lucide-react';
import type { ManagementMode, ProjectCategory, ProjectItem } from '../types';
import { createId } from '../lib/workspaceData';

interface NewProjectModalProps {
  githubWriteEnabled: boolean;
  defaultOwner?: string;
  onClose: () => void;
  onCreate: (project: ProjectItem, cliCommand?: string, createdOnGitHub?: boolean) => void;
}

export function NewProjectModal({
  githubWriteEnabled,
  defaultOwner,
  onClose,
  onCreate,
}: NewProjectModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('web');
  const [mode, setMode] = useState<ManagementMode>('repo');
  const [repoOwner, setRepoOwner] = useState(defaultOwner ?? '');
  const [branch, setBranch] = useState('main');
  const [language, setLanguage] = useState('TypeScript');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [createRemote, setCreateRemote] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const repoName = name.trim().replace(/\s+/g, '-');
    if (!repoName) return;

    setSubmitting(true);
    setError(null);

    try {
      if (mode === 'repo' && createRemote) {
        const res = await fetch('/api/github/repos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: repoName,
            description: description.trim(),
            visibility,
          }),
        });
        const data = await res.json();
        if (data?.created && data?.repo) {
          onCreate(
            {
              id: data.repo.id,
              name: data.repo.name,
              description: data.repo.description || description.trim() || 'No description provided.',
              category,
              mode: 'repo',
              status: 'active',
              repoOwner: data.repo.repoOwner,
              repoName: data.repo.repoName,
              repoUrl: data.repo.repoUrl,
              branch: data.repo.branch || 'main',
              language,
              visibility: data.repo.visibility || visibility,
              isFromGitHub: true,
              updatedAt: data.repo.updatedAt || new Date().toISOString(),
            },
            data.cliCommand,
            true
          );
          onClose();
          return;
        }

        onCreate(
          {
            id: createId('repo'),
            name: repoName,
            description: description.trim() || 'No description provided.',
            category,
            mode: 'repo',
            status: 'active',
            repoOwner: repoOwner.trim() || undefined,
            repoName,
            repoUrl: repoOwner.trim() ? `https://github.com/${repoOwner.trim()}/${repoName}` : undefined,
            branch: branch.trim() || 'main',
            language,
            visibility,
            updatedAt: new Date().toISOString(),
          },
          data?.cliCommand,
          false
        );
        onClose();
        return;
      }

      onCreate({
        id: createId('repo'),
        name: name.trim(),
        description: description.trim() || 'No description provided.',
        category,
        mode,
        status: 'active',
        repoOwner: mode === 'repo' ? repoOwner.trim() || undefined : undefined,
        repoName: mode === 'repo' ? repoName : undefined,
        repoUrl:
          mode === 'repo' && repoOwner.trim()
            ? `https://github.com/${repoOwner.trim()}/${repoName}`
            : undefined,
        branch: mode === 'repo' ? branch.trim() || 'main' : undefined,
        language,
        visibility,
        updatedAt: new Date().toISOString(),
      });
      onClose();
    } catch {
      setError('Could not create repository. Check the name and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            New Repository
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Management Mode
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('repo')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  mode === 'repo'
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <GitBranch className="h-4 w-4" />
                Track in GitHub Repo
              </button>
              <button
                type="button"
                onClick={() => setMode('self')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  mode === 'self'
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <User className="h-4 w-4" />
                Handle Myself
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Repository Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. my-api-service"
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Type
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProjectCategory)}
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-sm"
              >
                <option value="web">Web App</option>
                <option value="backend">Backend / API</option>
                <option value="tooling">CLI &amp; Tooling</option>
                <option value="library">Library</option>
                <option value="docs">Docs</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary for your GitHub repository README and card"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={repoOwner}
              onChange={(e) => setRepoOwner(e.target.value)}
              placeholder="Owner / username"
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs font-mono"
            />
            <input
              type="text"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              placeholder="Primary language"
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
            />
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
            >
              <option value="public">Public</option>
              <option value="private">Private</option>
            </select>
          </div>

          {mode === 'repo' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 px-3.5 py-2.5">
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createRemote}
                  onChange={(e) => setCreateRemote(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                {githubWriteEnabled
                  ? 'Also create this repository on GitHub now'
                  : 'Generate a ready gh repo create command'}
              </label>
              <input
                type="text"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="main"
                aria-label="Default branch"
                className="h-7 w-24 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs font-mono"
              />
            </div>
          )}

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Creating...' : 'Create Repository'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
