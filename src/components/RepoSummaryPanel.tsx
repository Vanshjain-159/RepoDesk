import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileCode2,
  Folder,
  RefreshCw,
} from 'lucide-react';
import type { GitHubRepoSummary } from '../types';
import { formatRelativeDate } from '../lib/workspaceData';

interface RepoSummaryPanelProps {
  owner: string;
  repo: string;
}

const LANG_COLORS = [
  'bg-blue-600',
  'bg-slate-700',
  'bg-emerald-600',
  'bg-amber-500',
  'bg-indigo-500',
  'bg-slate-400',
];

function buildMarkdownSummary(s: GitHubRepoSummary): string {
  const lines: string[] = [`## ${s.fullName}`];
  if (s.description) lines.push('', s.description);
  if (s.readmeExcerpt && s.readmeExcerpt !== s.description) {
    lines.push('', s.readmeExcerpt);
  }
  if (s.detectedStack.length > 0) {
    lines.push('', '### Tech Stack & Tools');
    for (const item of s.detectedStack) {
      lines.push(`- **${item.name}** (${item.category})`);
    }
  }
  if (s.languages.length > 0) {
    lines.push('', '### Languages');
    lines.push(s.languages.map((l) => `- ${l.name}: ${l.percent}%`).join('\n'));
  }
  if (s.dependencies.length > 0) {
    lines.push('', '### Runtime Dependencies');
    lines.push(s.dependencies.map((d) => `- ${d.name} (${d.version})`).join('\n'));
  }
  if (s.scripts.length > 0) {
    lines.push('', '### Scripts');
    lines.push(s.scripts.map((sc) => `- \`${sc.name}\`: \`${sc.command}\``).join('\n'));
  }
  if (s.pythonPackages.length > 0) {
    lines.push('', '### Python Packages');
    lines.push(s.pythonPackages.map((p) => `- ${p}`).join('\n'));
  }
  if (s.homepage) {
    lines.push('', `Live URL: ${s.homepage}`);
  }
  return lines.join('\n');
}

export function RepoSummaryPanel({ owner, repo }: RepoSummaryPanelProps) {
  const [summary, setSummary] = useState<GitHubRepoSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(
      `/api/github/repo-summary?owner=${encodeURIComponent(owner)}&repo=${encodeURIComponent(repo)}`
    )
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'Could not load repository summary.');
        return data as GitHubRepoSummary;
      })
      .then((data) => {
        if (!cancelled) setSummary(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setSummary(null);
          setError(err instanceof Error ? err.message : 'Failed to summarize repository.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [owner, repo, refreshTick]);

  const handleCopyMarkdown = () => {
    if (!summary) return;
    navigator.clipboard.writeText(buildMarkdownSummary(summary)).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800/70" />
        <div className="h-24 rounded-lg bg-slate-100 dark:bg-slate-800/70" />
        <div className="h-32 rounded-lg bg-slate-100 dark:bg-slate-800/70" />
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-4 text-xs text-red-700 dark:text-red-300">
        {error || 'Summary unavailable for this repository.'}
      </div>
    );
  }

  const createdDate = summary.createdAt
    ? new Date(summary.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '—';

  return (
    <div className="space-y-6">
      {/* Header actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Live summary · fetched directly from GitHub
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 px-3 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-500 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Markdown'}
          </button>
        </div>
      </div>

      {/* What this repo is */}
      <section className="space-y-2">
        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          What this repository is
        </h3>
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {summary.description || summary.readmeExcerpt || 'No description or README overview provided yet.'}
        </p>
        {summary.description && summary.readmeExcerpt && (
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {summary.readmeExcerpt}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span>Created {createdDate}</span>
          {summary.pushedAt && (
            <>
              <span aria-hidden="true">·</span>
              <span>Last push {formatRelativeDate(summary.pushedAt)}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{summary.sizeKb} KB</span>
          {summary.license && (
            <>
              <span aria-hidden="true">·</span>
              <span>{summary.license} license</span>
            </>
          )}
          {summary.homepage && (
            <>
              <span aria-hidden="true">·</span>
              <a
                href={summary.homepage}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
              >
                Live site
                <ExternalLink className="h-3 w-3" />
              </a>
            </>
          )}
        </div>
      </section>

      {/* Languages */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          Languages Used
        </h3>
        {summary.languages.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No language breakdown reported by GitHub yet.
          </p>
        ) : (
          <>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              {summary.languages.map((lang, idx) => (
                <div
                  key={lang.name}
                  style={{ width: `${Math.max(lang.percent, 1.5)}%` }}
                  className={LANG_COLORS[idx % LANG_COLORS.length]}
                  title={`${lang.name}: ${lang.percent}%`}
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
              {summary.languages.map((lang, idx) => (
                <span key={lang.name} className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                  <span className={`h-2 w-2 rounded-full ${LANG_COLORS[idx % LANG_COLORS.length]}`} aria-hidden="true" />
                  <span className="font-medium">{lang.name}</span>
                  <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {lang.percent}%
                  </span>
                </span>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Detected Stack & Tooling */}
      <section className="space-y-2">
        <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          Stack, Frameworks &amp; Tooling
        </h3>
        {summary.detectedStack.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No config manifests detected at root (add package.json, requirements.txt, or config files to inspect tools automatically).
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
            {summary.detectedStack.map((item) => (
              <div key={item.name} className="flex items-center justify-between gap-3 px-4 py-2 text-xs">
                <span className="font-medium text-slate-900 dark:text-slate-100">{item.name}</span>
                <span className="text-slate-500 dark:text-slate-400">{item.category}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Dependencies & Dev Dependencies */}
      {(summary.dependencies.length > 0 || summary.devDependencies.length > 0) && (
        <section className="space-y-3">
          {summary.dependencies.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Packages Used ({summary.dependencies.length})
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 max-h-52 overflow-y-auto">
                {summary.dependencies.map((dep) => (
                  <div key={dep.name} className="flex items-center justify-between gap-3 px-4 py-2 text-xs">
                    <span className="font-mono text-slate-800 dark:text-slate-200">{dep.name}</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">{dep.version}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {summary.devDependencies.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Build &amp; Dev Tools ({summary.devDependencies.length})
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 max-h-44 overflow-y-auto">
                {summary.devDependencies.map((dep) => (
                  <div key={dep.name} className="flex items-center justify-between gap-3 px-4 py-2 text-xs">
                    <span className="font-mono text-slate-800 dark:text-slate-200">{dep.name}</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">{dep.version}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Scripts */}
      {summary.scripts.length > 0 && (
        <section className="space-y-1.5">
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            NPM Scripts
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
            {summary.scripts.map((sc) => (
              <div key={sc.name} className="px-4 py-2 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <span className="font-mono font-medium text-slate-900 dark:text-slate-100 shrink-0">{sc.name}</span>
                <span className="font-mono text-slate-500 dark:text-slate-400 truncate">{sc.command}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Python packages */}
      {summary.pythonPackages.length > 0 && (
        <section className="space-y-1.5">
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Python Packages ({summary.pythonPackages.length})
          </h3>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3 text-xs font-mono text-slate-700 dark:text-slate-300 space-y-1 max-h-44 overflow-y-auto">
            {summary.pythonPackages.map((pkg) => (
              <p key={pkg}>{pkg}</p>
            ))}
          </div>
        </section>
      )}

      {/* Root files & folders */}
      {summary.rootItems.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Top-Level Structure ({summary.rootItems.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2.5">
            {summary.rootItems.map((item) => (
              <div key={item.name} className="flex items-center gap-2 py-1 text-xs min-w-0">
                {item.type === 'dir' ? (
                  <Folder className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                ) : (
                  <FileCode2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                )}
                <span className="font-mono text-slate-700 dark:text-slate-300 truncate">{item.name}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Contributors & Recent Work */}
      {(summary.contributors.length > 0 || summary.recentCommits.length > 0) && (
        <section className="space-y-3">
          {summary.contributors.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Contributors
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                {summary.contributors.map((c) => (
                  <a
                    key={c.login}
                    href={c.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-3 px-4 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <span className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-medium">
                      {c.avatarUrl && (
                        <img
                          src={c.avatarUrl}
                          alt={c.login}
                          referrerPolicy="no-referrer"
                          className="h-5 w-5 rounded-full object-cover"
                        />
                      )}
                      {c.login}
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {c.contributions} commit{c.contributions === 1 ? '' : 's'}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {summary.recentCommits.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Recent Work ({summary.recentCommits.length} latest commits)
              </h3>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                {summary.recentCommits.slice(0, 6).map((c) => (
                  <li key={c.sha} className="px-4 py-2.5 text-xs">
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
            </div>
          )}
        </section>
      )}
    </div>
  );
}
