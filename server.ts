import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const WORKSPACE_FILE = path.join(DATA_DIR, 'workspace.json');

const GITHUB_USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
const GITHUB_REPO_RE = /^[a-zA-Z0-9._-]{1,100}$/;

function hasGitHubToken(): boolean {
  return Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_TOKEN.trim().length > 0);
}

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'repodesk-github-workspace',
  };
  if (hasGitHubToken()) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN!.trim()}`;
  }
  return headers;
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function shellEscape(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ');
}

async function fetchJson(url: string, init?: RequestInit) {
  const res = await fetch(url, { ...init, headers: { ...githubHeaders(), ...(init?.headers ?? {}) } });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { ok: res.ok, status: res.status, json, rateRemaining: res.headers.get('x-ratelimit-remaining') };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      githubWriteEnabled: hasGitHubToken(),
    });
  });

  app.get('/api/workspace', (_req, res) => {
    try {
      ensureDataDir();
      if (!fs.existsSync(WORKSPACE_FILE)) {
        res.json({ exists: false, data: null });
        return;
      }
      const raw = fs.readFileSync(WORKSPACE_FILE, 'utf-8');
      res.json({ exists: true, data: JSON.parse(raw) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load workspace' });
    }
  });

  app.put('/api/workspace', (req, res) => {
    try {
      const payload = req.body;
      if (!payload || typeof payload !== 'object') {
        res.status(400).json({ error: 'Invalid workspace payload' });
        return;
      }
      ensureDataDir();
      const tmpFile = `${WORKSPACE_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf-8');
      fs.renameSync(tmpFile, WORKSPACE_FILE);
      res.json({ ok: true, savedAt: new Date().toISOString() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save workspace' });
    }
  });

  // Sync GitHub profile, repositories, and recent events
  app.get('/api/github/sync', async (req, res) => {
    const requestedUsername = String(req.query.username ?? '').trim();
    const tokenActive = hasGitHubToken();

    if (!requestedUsername && !tokenActive) {
      res.status(400).json({ error: 'Enter a valid GitHub username (letters, numbers, hyphens).' });
      return;
    }
    if (requestedUsername && !GITHUB_USERNAME_RE.test(requestedUsername)) {
      res.status(400).json({ error: 'Enter a valid GitHub username (letters, numbers, hyphens).' });
      return;
    }

    try {
      let authUser: Record<string, unknown> | null = null;
      if (tokenActive) {
        const authRes = await fetchJson('https://api.github.com/user');
        if (authRes.ok && authRes.json && typeof authRes.json === 'object') {
          authUser = authRes.json as Record<string, unknown>;
        }
      }

      const username = requestedUsername || String(authUser?.login ?? '');
      const matchesAuthUser =
        Boolean(authUser) &&
        String(authUser?.login ?? '').toLowerCase() === username.toLowerCase();

      const reposUrl = matchesAuthUser
        ? 'https://api.github.com/user/repos?visibility=all&affiliation=owner,collaborator,organization_member&sort=updated&per_page=100'
        : `https://api.github.com/users/${encodeURIComponent(username)}/repos?type=all&sort=updated&per_page=100`;

      const [userRes, reposRes, eventsRes] = await Promise.all([
        matchesAuthUser
          ? Promise.resolve({ ok: true, status: 200, json: authUser })
          : fetchJson(`https://api.github.com/users/${encodeURIComponent(username)}`),
        fetchJson(reposUrl),
        fetchJson(`https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=25`),
      ]);

      if (!userRes.ok) {
        const message =
          userRes.status === 404
            ? `GitHub user "${username}" was not found.`
            : userRes.status === 403
              ? 'GitHub public API rate limit reached. Try again later.'
              : `GitHub request failed (HTTP ${userRes.status}).`;
        res.status(userRes.status === 404 ? 404 : 502).json({ error: message });
        return;
      }

      const user = userRes.json as Record<string, unknown>;
      const repos = Array.isArray(reposRes.json) ? (reposRes.json as Array<Record<string, unknown>>) : [];
      const events = Array.isArray(eventsRes.json) ? (eventsRes.json as Array<Record<string, unknown>>) : [];

      res.json({
        includesPrivate: matchesAuthUser,
        fetchedCount: repos.length,
        profile: {
          login: String(user.login ?? username),
          name: String(user.name ?? user.login ?? username),
          avatarUrl: String(user.avatar_url ?? ''),
          bio: String(user.bio ?? ''),
          publicRepos: Number(user.public_repos ?? repos.length),
          followers: Number(user.followers ?? 0),
          htmlUrl: String(user.html_url ?? `https://github.com/${username}`),
          syncedAt: new Date().toISOString(),
        },
        repos: repos.map((repo) => {
          const ownerObj = (repo.owner ?? {}) as Record<string, unknown>;
          return {
            id: `gh-repo-${String(repo.id)}`,
            name: String(repo.name ?? ''),
            description: String(repo.description ?? 'No description provided.'),
            repoOwner: String(ownerObj.login ?? username),
            repoName: String(repo.name ?? ''),
            repoUrl: String(repo.html_url ?? ''),
            homepage: repo.homepage ? String(repo.homepage) : undefined,
            branch: String(repo.default_branch ?? 'main'),
            language: repo.language ? String(repo.language) : 'Code',
            stars: Number(repo.stargazers_count ?? 0),
            forks: Number(repo.forks_count ?? 0),
            openIssues: Number(repo.open_issues_count ?? 0),
            archived: Boolean(repo.archived),
            isFork: Boolean(repo.fork),
            visibility: repo.private ? 'private' : 'public',
            topics: Array.isArray(repo.topics) ? (repo.topics as string[]) : [],
            updatedAt: String(repo.updated_at ?? new Date().toISOString()),
          };
        }),
        events: events.slice(0, 20).map((ev) => {
          const repoObj = (ev.repo ?? {}) as Record<string, unknown>;
          const payload = (ev.payload ?? {}) as Record<string, unknown>;
          const type = String(ev.type ?? 'Event');
          let summary = type.replace(/Event$/, '');
          if (type === 'PushEvent') {
            const refBranch = String(payload.ref ?? '').replace('refs/heads/', '');
            if (Array.isArray(payload.commits) && payload.commits.length > 0) {
              const count = payload.commits.length;
              const head = (payload.commits[0] as Record<string, unknown> | undefined)?.message;
              summary = head
                ? `Pushed ${count} commit${count === 1 ? '' : 's'}: ${String(head).split('\n')[0]}`
                : `Pushed ${count} commit${count === 1 ? '' : 's'}`;
            } else {
              summary = refBranch ? `Pushed to ${refBranch}` : 'Pushed changes';
            }
          } else if (type === 'IssueCommentEvent' && payload.comment) {
            const commentBody = String((payload.comment as Record<string, unknown>).body ?? '');
            summary = `Commented: ${commentBody.slice(0, 120)}`;
          } else if (type === 'IssuesEvent' && payload.issue) {
            const issueTitle = String((payload.issue as Record<string, unknown>).title ?? '');
            summary = `${String(payload.action ?? 'Updated')} issue: ${issueTitle}`;
          } else if (type === 'PullRequestEvent' && payload.pull_request) {
            const prTitle = String((payload.pull_request as Record<string, unknown>).title ?? '');
            summary = `${String(payload.action ?? 'Updated')} PR: ${prTitle}`;
          } else if (type === 'CreateEvent') {
            summary = `Created ${String(payload.ref_type ?? 'ref')} ${String(payload.ref ?? '')}`.trim();
          }
          return {
            id: String(ev.id ?? `${type}-${Date.now()}`),
            type,
            repoFullName: String(repoObj.name ?? ''),
            summary,
            createdAt: String(ev.created_at ?? new Date().toISOString()),
          };
        }),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'GitHub sync failed' });
    }
  });

  // Repository details: commits, branches, open issues/PRs, comments
  app.get('/api/github/repo-details', async (req, res) => {
    const owner = String(req.query.owner ?? '').trim();
    const repo = String(req.query.repo ?? '').trim();
    if (!GITHUB_USERNAME_RE.test(owner) || !GITHUB_REPO_RE.test(repo)) {
      res.status(400).json({ error: 'Invalid repository owner or name.' });
      return;
    }

    try {
      const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
      const [commitsRes, branchesRes, issuesRes, commentsRes] = await Promise.all([
        fetchJson(`${base}/commits?per_page=10`),
        fetchJson(`${base}/branches?per_page=20`),
        fetchJson(`${base}/issues?state=open&per_page=20`),
        fetchJson(`${base}/issues/comments?sort=updated&direction=desc&per_page=15`),
      ]);

      const commits = Array.isArray(commitsRes.json) ? (commitsRes.json as Array<Record<string, unknown>>) : [];
      const branches = Array.isArray(branchesRes.json) ? (branchesRes.json as Array<Record<string, unknown>>) : [];
      const issues = Array.isArray(issuesRes.json) ? (issuesRes.json as Array<Record<string, unknown>>) : [];
      const comments = Array.isArray(commentsRes.json) ? (commentsRes.json as Array<Record<string, unknown>>) : [];

      res.json({
        commits: commits.map((c) => {
          const commitObj = (c.commit ?? {}) as Record<string, unknown>;
          const authorObj = (commitObj.author ?? {}) as Record<string, unknown>;
          return {
            sha: String(c.sha ?? '').slice(0, 7),
            message: String(commitObj.message ?? '').split('\n')[0],
            author: String(authorObj.name ?? 'Contributor'),
            date: String(authorObj.date ?? new Date().toISOString()),
            url: String(c.html_url ?? ''),
          };
        }),
        branches: branches.map((b) => {
          const commitObj = (b.commit ?? {}) as Record<string, unknown>;
          return {
            name: String(b.name ?? ''),
            protected: Boolean(b.protected),
            sha: String(commitObj.sha ?? '').slice(0, 7),
          };
        }),
        issues: issues.map((iss) => ({
          number: Number(iss.number ?? 0),
          title: String(iss.title ?? ''),
          state: String(iss.state ?? 'open'),
          isPullRequest: Boolean(iss.pull_request),
          url: String(iss.html_url ?? ''),
          comments: Number(iss.comments ?? 0),
          updatedAt: String(iss.updated_at ?? new Date().toISOString()),
        })),
        comments: comments.map((cm) => {
          const userObj = (cm.user ?? {}) as Record<string, unknown>;
          return {
            id: String(cm.id ?? ''),
            author: String(userObj.login ?? 'user'),
            body: String(cm.body ?? ''),
            url: String(cm.html_url ?? ''),
            updatedAt: String(cm.updated_at ?? new Date().toISOString()),
          };
        }),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load repository details' });
    }
  });

  // Live, stateless summary of everything used to build a repository (never stored on disk)
  app.get('/api/github/repo-summary', async (req, res) => {
    const owner = String(req.query.owner ?? '').trim();
    const repo = String(req.query.repo ?? '').trim();
    if (!GITHUB_USERNAME_RE.test(owner) || !GITHUB_REPO_RE.test(repo)) {
      res.status(400).json({ error: 'Invalid repository owner or name.' });
      return;
    }

    try {
      const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
      const [metaRes, langRes, contentsRes, readmeRes, commitsRes, contribRes] = await Promise.all([
        fetchJson(base),
        fetchJson(`${base}/languages`),
        fetchJson(`${base}/contents`),
        fetchJson(`${base}/readme`),
        fetchJson(`${base}/commits?per_page=10`),
        fetchJson(`${base}/contributors?per_page=10`),
      ]);

      if (!metaRes.ok) {
        res.status(metaRes.status === 404 ? 404 : 502).json({
          error:
            metaRes.status === 404
              ? 'Repository not found or private.'
              : `GitHub request failed (HTTP ${metaRes.status}).`,
        });
        return;
      }

      const meta = (metaRes.json ?? {}) as Record<string, unknown>;
      const langObj = (langRes.ok && langRes.json && typeof langRes.json === 'object' ? langRes.json : {}) as Record<string, number>;
      const totalBytes = Object.values(langObj).reduce((sum, v) => sum + (typeof v === 'number' ? v : 0), 0);
      const languages = Object.entries(langObj)
        .filter(([, bytes]) => typeof bytes === 'number' && bytes > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([name, bytes]) => ({
          name,
          bytes,
          percent: totalBytes > 0 ? Math.round((bytes / totalBytes) * 1000) / 10 : 0,
        }));

      const rawContents = Array.isArray(contentsRes.json) ? (contentsRes.json as Array<Record<string, unknown>>) : [];
      const rootItems = rawContents.map((item) => ({
        name: String(item.name ?? ''),
        type: item.type === 'dir' ? 'dir' : 'file',
        size: Number(item.size ?? 0),
      }));
      const rootNames = new Set(rootItems.map((i) => i.name.toLowerCase()));

      // Fetch package.json and requirements.txt only if present at root
      const [pkgRes, reqRes] = await Promise.all([
        rootNames.has('package.json') ? fetchJson(`${base}/contents/package.json`) : Promise.resolve(null),
        rootNames.has('requirements.txt') ? fetchJson(`${base}/contents/requirements.txt`) : Promise.resolve(null),
      ]);

      const decodeGitHubFile = (resObj: { ok: boolean; json: unknown } | null): string => {
        if (!resObj || !resObj.ok || !resObj.json || typeof resObj.json !== 'object') return '';
        const content = (resObj.json as Record<string, unknown>).content;
        if (typeof content !== 'string') return '';
        return Buffer.from(content.replace(/\n/g, ''), 'base64').toString('utf-8');
      };

      const dependencies: Array<{ name: string; version: string }> = [];
      const devDependencies: Array<{ name: string; version: string }> = [];
      const scripts: Array<{ name: string; command: string }> = [];

      const pkgText = decodeGitHubFile(pkgRes);
      if (pkgText) {
        try {
          const pkg = JSON.parse(pkgText) as Record<string, unknown>;
          if (pkg.dependencies && typeof pkg.dependencies === 'object') {
            for (const [k, v] of Object.entries(pkg.dependencies as Record<string, unknown>)) {
              dependencies.push({ name: k, version: String(v ?? '') });
            }
          }
          if (pkg.devDependencies && typeof pkg.devDependencies === 'object') {
            for (const [k, v] of Object.entries(pkg.devDependencies as Record<string, unknown>)) {
              devDependencies.push({ name: k, version: String(v ?? '') });
            }
          }
          if (pkg.scripts && typeof pkg.scripts === 'object') {
            for (const [k, v] of Object.entries(pkg.scripts as Record<string, unknown>)) {
              scripts.push({ name: k, command: String(v ?? '') });
            }
          }
        } catch {
          // Ignore malformed package.json
        }
      }

      const pythonPackages: string[] = [];
      const reqText = decodeGitHubFile(reqRes);
      if (reqText) {
        for (const line of reqText.split('\n')) {
          const cleaned = line.trim();
          if (cleaned && !cleaned.startsWith('#')) {
            pythonPackages.push(cleaned);
          }
        }
      }

      // Detect frameworks, styling, build tools, and deployment configs
      const allDepNames = new Set([
        ...dependencies.map((d) => d.name.toLowerCase()),
        ...devDependencies.map((d) => d.name.toLowerCase()),
        ...pythonPackages.map((p) => p.split(/[=<>!~]/)[0].trim().toLowerCase()),
      ]);

      const detectedStack: Array<{ name: string; category: string }> = [];
      const addIf = (cond: boolean, name: string, category: string) => {
        if (cond && !detectedStack.some((s) => s.name === name)) {
          detectedStack.push({ name, category });
        }
      };

      // Frameworks & Libraries
      addIf(allDepNames.has('next'), 'Next.js', 'Framework');
      addIf(allDepNames.has('react'), 'React', 'Framework');
      addIf(allDepNames.has('vue'), 'Vue', 'Framework');
      addIf(allDepNames.has('svelte'), 'Svelte', 'Framework');
      addIf(allDepNames.has('@angular/core'), 'Angular', 'Framework');
      addIf(allDepNames.has('express'), 'Express', 'Backend');
      addIf(allDepNames.has('fastify'), 'Fastify', 'Backend');
      addIf(allDepNames.has('django'), 'Django', 'Backend');
      addIf(allDepNames.has('flask'), 'Flask', 'Backend');
      addIf(allDepNames.has('fastapi'), 'FastAPI', 'Backend');
      addIf(allDepNames.has('framer-motion') || allDepNames.has('motion'), 'Framer Motion', 'UI & Animation');
      addIf(allDepNames.has('tailwindcss') || allDepNames.has('@tailwindcss/vite') || [...rootNames].some((n) => n.startsWith('tailwind.config')), 'Tailwind CSS', 'Styling');
      addIf(allDepNames.has('lucide-react'), 'Lucide Icons', 'UI & Animation');
      addIf(allDepNames.has('three'), 'Three.js', 'Graphics');
      addIf(allDepNames.has('recharts'), 'Recharts', 'Charts');
      addIf(allDepNames.has('axios'), 'Axios', 'Networking');
      addIf(allDepNames.has('zod'), 'Zod', 'Validation');

      // Languages & Tooling
      addIf(allDepNames.has('typescript') || rootNames.has('tsconfig.json'), 'TypeScript', 'Tooling');
      addIf(allDepNames.has('vite') || [...rootNames].some((n) => n.startsWith('vite.config')), 'Vite', 'Build');
      addIf(allDepNames.has('webpack') || [...rootNames].some((n) => n.startsWith('webpack.config')), 'Webpack', 'Build');
      addIf(allDepNames.has('esbuild'), 'esbuild', 'Build');
      addIf(allDepNames.has('eslint') || [...rootNames].some((n) => n.includes('eslint')), 'ESLint', 'Quality');
      addIf(allDepNames.has('prettier') || [...rootNames].some((n) => n.includes('prettier')), 'Prettier', 'Quality');
      addIf(allDepNames.has('vitest') || allDepNames.has('jest') || allDepNames.has('pytest'), 'Automated Testing', 'Quality');

      // Deployment & Config
      addIf(rootNames.has('vercel.json'), 'Vercel', 'Hosting');
      addIf(rootNames.has('netlify.toml'), 'Netlify', 'Hosting');
      addIf(rootNames.has('dockerfile') || rootNames.has('docker-compose.yml'), 'Docker', 'Infrastructure');
      addIf(rootNames.has('.github'), 'GitHub Actions', 'CI / CD');
      addIf(rootNames.has('cargo.toml'), 'Rust / Cargo', 'Build');
      addIf(rootNames.has('go.mod'), 'Go Modules', 'Build');
      addIf(rootNames.has('pyproject.toml') || rootNames.has('requirements.txt'), 'Python', 'Runtime');
      addIf(rootNames.has('pom.xml') || rootNames.has('build.gradle'), 'JVM Build', 'Build');

      // Plain-text excerpt from README (never raw HTML)
      const readmeRaw = decodeGitHubFile(readmeRes);
      const readmeExcerpt = readmeRaw
        ? readmeRaw
            .split('\n')
            .map((l) => l.trim())
            .filter(
              (l) =>
                l.length > 0 &&
                !l.startsWith('#') &&
                !l.startsWith('![') &&
                !l.startsWith('[!') &&
                !l.startsWith('<') &&
                !l.startsWith('```') &&
                !l.startsWith('---')
            )
            .slice(0, 3)
            .join(' ')
            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
            .replace(/[*_`~]/g, '')
            .slice(0, 420)
        : '';

      const commits = (Array.isArray(commitsRes.json) ? (commitsRes.json as Array<Record<string, unknown>>) : []).map((c) => {
        const commitObj = (c.commit ?? {}) as Record<string, unknown>;
        const authorObj = (commitObj.author ?? {}) as Record<string, unknown>;
        return {
          sha: String(c.sha ?? '').slice(0, 7),
          message: String(commitObj.message ?? '').split('\n')[0],
          author: String(authorObj.name ?? 'Contributor'),
          date: String(authorObj.date ?? new Date().toISOString()),
          url: String(c.html_url ?? ''),
        };
      });

      const contributors = (Array.isArray(contribRes.json) ? (contribRes.json as Array<Record<string, unknown>>) : []).map((ct) => ({
        login: String(ct.login ?? ''),
        contributions: Number(ct.contributions ?? 0),
        avatarUrl: String(ct.avatar_url ?? ''),
        url: String(ct.html_url ?? ''),
      }));

      const licenseObj = meta.license && typeof meta.license === 'object' ? (meta.license as Record<string, unknown>) : null;

      res.json({
        name: String(meta.name ?? repo),
        fullName: String(meta.full_name ?? `${owner}/${repo}`),
        description: String(meta.description ?? ''),
        homepage: meta.homepage ? String(meta.homepage) : '',
        defaultBranch: String(meta.default_branch ?? 'main'),
        license: licenseObj?.spdx_id && licenseObj.spdx_id !== 'NOASSERTION' ? String(licenseObj.spdx_id) : '',
        sizeKb: Number(meta.size ?? 0),
        stars: Number(meta.stargazers_count ?? 0),
        forks: Number(meta.forks_count ?? 0),
        openIssues: Number(meta.open_issues_count ?? 0),
        topics: Array.isArray(meta.topics) ? (meta.topics as string[]) : [],
        createdAt: String(meta.created_at ?? ''),
        pushedAt: String(meta.pushed_at ?? ''),
        readmeExcerpt,
        languages,
        detectedStack,
        dependencies,
        devDependencies,
        scripts,
        pythonPackages,
        rootItems,
        recentCommits: commits,
        contributors,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to summarize repository' });
    }
  });

  // Create repository directly (with GITHUB_TOKEN) or return ready gh CLI command
  app.post('/api/github/repos', async (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    const description = String(req.body?.description ?? '').trim();
    const isPrivate = req.body?.visibility === 'private';

    if (!GITHUB_REPO_RE.test(name)) {
      res.status(400).json({ error: 'Invalid repository name.' });
      return;
    }

    const cliCommand = `gh repo create ${name} ${isPrivate ? '--private' : '--public'}${
      description ? ` --description "${shellEscape(description)}"` : ''
    } --clone`;

    if (hasGitHubToken()) {
      try {
        const ghRes = await fetchJson('https://api.github.com/user/repos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, description, private: isPrivate }),
        });
        if (!ghRes.ok) {
          res.status(502).json({
            created: false,
            mode: 'ready_cli',
            cliCommand,
            error: `GitHub API returned HTTP ${ghRes.status}.`,
          });
          return;
        }
        const created = ghRes.json as Record<string, unknown>;
        const ownerObj = (created.owner ?? {}) as Record<string, unknown>;
        res.json({
          created: true,
          mode: 'pushed',
          repo: {
            id: `gh-repo-${String(created.id)}`,
            name: String(created.name ?? name),
            description: String(created.description ?? description),
            repoOwner: String(ownerObj.login ?? ''),
            repoName: String(created.name ?? name),
            repoUrl: String(created.html_url ?? ''),
            branch: String(created.default_branch ?? 'main'),
            visibility: created.private ? 'private' : 'public',
            updatedAt: String(created.updated_at ?? new Date().toISOString()),
          },
          cliCommand,
        });
        return;
      } catch (err) {
        res.status(502).json({
          created: false,
          mode: 'ready_cli',
          cliCommand,
          error: err instanceof Error ? err.message : 'Failed to create repository on GitHub.',
        });
        return;
      }
    }

    res.json({ created: false, mode: 'ready_cli', cliCommand });
  });

  // Update repository metadata (description, homepage, archived)
  app.patch('/api/github/repos/:owner/:repo', async (req, res) => {
    const owner = String(req.params.owner ?? '').trim();
    const repo = String(req.params.repo ?? '').trim();
    if (!GITHUB_USERNAME_RE.test(owner) || !GITHUB_REPO_RE.test(repo)) {
      res.status(400).json({ error: 'Invalid repository owner or name.' });
      return;
    }

    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : undefined;
    const homepage = typeof req.body?.homepage === 'string' ? req.body.homepage.trim() : undefined;
    const archived = typeof req.body?.archived === 'boolean' ? req.body.archived : undefined;

    const flags: string[] = [];
    if (description !== undefined) flags.push(`--description "${shellEscape(description)}"`);
    if (homepage !== undefined) flags.push(`--homepage "${shellEscape(homepage)}"`);
    const cliCommand =
      archived === true
        ? `gh repo archive ${owner}/${repo} --yes`
        : `gh repo edit ${owner}/${repo}${flags.length ? ` ${flags.join(' ')}` : ''}`;

    if (hasGitHubToken()) {
      try {
        const body: Record<string, unknown> = {};
        if (description !== undefined) body.description = description;
        if (homepage !== undefined) body.homepage = homepage;
        if (archived !== undefined) body.archived = archived;
        const ghRes = await fetchJson(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        if (!ghRes.ok) {
          res.status(502).json({ updated: false, mode: 'ready_cli', cliCommand, error: `GitHub API returned HTTP ${ghRes.status}.` });
          return;
        }
        res.json({ updated: true, mode: 'pushed', cliCommand });
        return;
      } catch (err) {
        res.status(502).json({ updated: false, mode: 'ready_cli', cliCommand, error: err instanceof Error ? err.message : 'Network error updating repo.' });
        return;
      }
    }

    res.json({ updated: false, mode: 'ready_cli', cliCommand });
  });

  // Create issue directly or return gh issue create command
  app.post('/api/github/issues', async (req, res) => {
    const owner = String(req.body?.owner ?? '').trim();
    const repo = String(req.body?.repo ?? '').trim();
    const title = String(req.body?.title ?? '').trim();
    const body = String(req.body?.body ?? '').trim();

    if (!title) {
      res.status(400).json({ error: 'Issue title is required.' });
      return;
    }

    const cliCommand =
      owner && repo
        ? `gh issue create --repo ${owner}/${repo} --title "${shellEscape(title)}" --body "${shellEscape(body)}"`
        : `gh issue create --title "${shellEscape(title)}" --body "${shellEscape(body)}"`;

    if (hasGitHubToken() && GITHUB_USERNAME_RE.test(owner) && GITHUB_REPO_RE.test(repo)) {
      try {
        const ghRes = await fetchJson(
          `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, body }),
          }
        );
        if (!ghRes.ok) {
          res.status(502).json({ created: false, mode: 'ready_cli', cliCommand, error: `GitHub returned HTTP ${ghRes.status}.` });
          return;
        }
        const created = ghRes.json as Record<string, unknown>;
        res.json({
          created: true,
          mode: 'pushed',
          issueNumber: Number(created.number ?? 0),
          url: String(created.html_url ?? ''),
          cliCommand,
        });
        return;
      } catch (err) {
        res.status(502).json({ created: false, mode: 'ready_cli', cliCommand, error: err instanceof Error ? err.message : 'Failed to create issue.' });
        return;
      }
    }

    res.json({ created: false, mode: 'ready_cli', cliCommand });
  });

  // Close or reopen issue
  app.patch('/api/github/issues/:owner/:repo/:number', async (req, res) => {
    const owner = String(req.params.owner ?? '').trim();
    const repo = String(req.params.repo ?? '').trim();
    const num = Number(req.params.number);
    const state = req.body?.state === 'open' ? 'open' : 'closed';

    if (!GITHUB_USERNAME_RE.test(owner) || !GITHUB_REPO_RE.test(repo) || !Number.isInteger(num) || num < 1) {
      res.status(400).json({ error: 'Invalid issue target.' });
      return;
    }

    const cliCommand = `gh issue ${state === 'closed' ? 'close' : 'reopen'} ${num} --repo ${owner}/${repo}`;

    if (hasGitHubToken()) {
      try {
        const ghRes = await fetchJson(
          `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues/${num}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ state }),
          }
        );
        if (!ghRes.ok) {
          res.status(502).json({ updated: false, mode: 'ready_cli', cliCommand, error: `GitHub returned HTTP ${ghRes.status}.` });
          return;
        }
        res.json({ updated: true, mode: 'pushed', cliCommand });
        return;
      } catch (err) {
        res.status(502).json({ updated: false, mode: 'ready_cli', cliCommand, error: err instanceof Error ? err.message : 'Failed to update issue.' });
        return;
      }
    }

    res.json({ updated: false, mode: 'ready_cli', cliCommand });
  });

  // Push comment directly to GitHub issue/PR or return gh/git CLI command
  app.post('/api/github/push-comment', async (req, res) => {
    const owner = String(req.body?.owner ?? '').trim();
    const repo = String(req.body?.repo ?? '').trim();
    const body = String(req.body?.body ?? '').trim();
    const issueNumber = req.body?.issueNumber ? Number(req.body.issueNumber) : null;
    const branch = String(req.body?.branch ?? 'main').trim();

    if (!body) {
      res.status(400).json({ error: 'Comment body cannot be empty.' });
      return;
    }

    const safeMessage = shellEscape(body);
    const cliCommand =
      issueNumber && owner && repo
        ? `gh issue comment ${issueNumber} --repo ${owner}/${repo} --body "${safeMessage}"`
        : owner && repo
          ? `git add -A && git commit -m "${safeMessage}" && git push origin ${branch}`
          : `git commit -m "${safeMessage}"`;

    if (hasGitHubToken() && issueNumber && GITHUB_USERNAME_RE.test(owner) && GITHUB_REPO_RE.test(repo)) {
      try {
        const ghRes = await fetchJson(
          `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues/${issueNumber}/comments`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ body }),
          }
        );
        if (!ghRes.ok) {
          res.status(502).json({
            pushed: false,
            mode: 'ready_cli',
            cliCommand,
            error: `GitHub returned HTTP ${ghRes.status}.`,
          });
          return;
        }
        const created = ghRes.json as Record<string, unknown>;
        res.json({
          pushed: true,
          mode: 'pushed',
          remoteUrl: String(created.html_url ?? ''),
          cliCommand,
        });
        return;
      } catch (err) {
        res.status(502).json({
          pushed: false,
          mode: 'ready_cli',
          cliCommand,
          error: err instanceof Error ? err.message : 'Network error pushing to GitHub',
        });
        return;
      }
    }

    res.json({
      pushed: false,
      mode: 'ready_cli',
      cliCommand,
      remoteUrl: owner && repo ? `https://github.com/${owner}/${repo}` : '',
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RepoDesk server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
