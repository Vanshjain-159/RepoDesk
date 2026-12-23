import DOMPurify from 'dompurify';
import type { SvgDocument, WorkspaceState } from '../types';

export const COVER_IMAGES = {
  desk: '/src/assets/images/developer_desk_cover_1798021133945.jpg',
} as const;

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function serializeSvgDocument(doc: SvgDocument): string {
  if (doc.importedSvg) {
    return DOMPurify.sanitize(doc.importedSvg, { USE_PROFILES: { svg: true } });
  }
  const layerGroups = doc.layers
    .map((layer) => {
      const visibility = layer.visible ? '' : ' display="none"';
      const safeName = layer.name.replace(/"/g, '&quot;');
      const sw = layer.strokeWidth ?? 1.5;
      if (layer.kind === 'rect') {
        return `  <g id="${layer.id}" data-layer-name="${safeName}"${visibility}>
    <rect x="${layer.x}" y="${layer.y}" width="${layer.width ?? 120}" height="${layer.height ?? 64}" rx="${layer.rx ?? 10}" fill="${layer.fill}" stroke="${layer.stroke}" stroke-width="${sw}" />
  </g>`;
      }
      if (layer.kind === 'circle') {
        return `  <g id="${layer.id}" data-layer-name="${safeName}"${visibility}>
    <circle cx="${layer.x}" cy="${layer.y}" r="${layer.radius ?? 24}" fill="${layer.fill}" stroke="${layer.stroke}" stroke-width="${sw}" />
  </g>`;
      }
      if (layer.kind === 'line') {
        return `  <g id="${layer.id}" data-layer-name="${safeName}"${visibility}>
    <line x1="${layer.x}" y1="${layer.y}" x2="${layer.x2 ?? layer.x + 120}" y2="${layer.y2 ?? layer.y}" stroke="${layer.stroke}" stroke-width="${sw}" stroke-linecap="round" />
  </g>`;
      }
      const safeText = (layer.text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return `  <g id="${layer.id}" data-layer-name="${safeName}"${visibility}>
    <text x="${layer.x}" y="${layer.y}" fill="${layer.fill}" font-family="Plus Jakarta Sans, sans-serif" font-size="${layer.fontSize ?? 16}" font-weight="600">${safeText}</text>
  </g>`;
    })
    .join('\n');

  const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${doc.width} ${doc.height}" width="${doc.width}" height="${doc.height}">
  <rect width="${doc.width}" height="${doc.height}" fill="${doc.background}" />
${layerGroups}
</svg>`;
  return DOMPurify.sanitize(raw, { USE_PROFILES: { svg: true } });
}

export function createStarterRepoArchitectureDoc(projectId?: string): SvgDocument {
  return {
    id: 'svg-repo-arch',
    title: 'Repository Architecture',
    projectId,
    width: 760,
    height: 300,
    background: '#f8fafc',
    updatedAt: new Date().toISOString(),
    layers: [
      { id: 'ra-title', name: 'Diagram Title', visible: true, kind: 'text', x: 36, y: 46, text: 'GitHub Repository Architecture & Deployment Flow', fontSize: 18, fill: '#0f172a', stroke: 'none' },
      { id: 'ra-line-1', name: 'PR Link', visible: true, kind: 'line', x: 204, y: 158, x2: 292, y2: 158, fill: 'none', stroke: '#475569', strokeWidth: 2.5 },
      { id: 'ra-line-2', name: 'CI Link', visible: true, kind: 'line', x: 452, y: 158, x2: 536, y2: 158, fill: 'none', stroke: '#2563eb', strokeWidth: 2.5 },
      { id: 'ra-box-1', name: 'Feature Branch', visible: true, kind: 'rect', x: 44, y: 108, width: 160, height: 100, rx: 10, fill: '#ffffff', stroke: '#cbd5e1', strokeWidth: 1.5 },
      { id: 'ra-box-2', name: 'Pull Request & CI', visible: true, kind: 'rect', x: 292, y: 108, width: 160, height: 100, rx: 10, fill: '#eff6ff', stroke: '#2563eb', strokeWidth: 1.5 },
      { id: 'ra-box-3', name: 'Main Release', visible: true, kind: 'rect', x: 536, y: 108, width: 180, height: 100, rx: 10, fill: '#ffffff', stroke: '#cbd5e1', strokeWidth: 1.5 },
      { id: 'ra-dot-1', name: 'Branch Node', visible: true, kind: 'circle', x: 124, y: 184, radius: 6, fill: '#0f172a', stroke: '#64748b', strokeWidth: 1.5 },
      { id: 'ra-dot-2', name: 'CI Node', visible: true, kind: 'circle', x: 372, y: 184, radius: 6, fill: '#2563eb', stroke: '#1d4ed8', strokeWidth: 1.5 },
      { id: 'ra-dot-3', name: 'Release Node', visible: true, kind: 'circle', x: 626, y: 184, radius: 6, fill: '#0f172a', stroke: '#64748b', strokeWidth: 1.5 },
      { id: 'ra-lbl-1', name: 'Branch Label', visible: true, kind: 'text', x: 66, y: 146, text: '01. Feature Branch', fontSize: 13, fill: '#0f172a', stroke: 'none' },
      { id: 'ra-lbl-2', name: 'PR Label', visible: true, kind: 'text', x: 314, y: 146, text: '02. PR & Checks', fontSize: 13, fill: '#1e3a8a', stroke: 'none' },
      { id: 'ra-lbl-3', name: 'Main Label', visible: true, kind: 'text', x: 558, y: 146, text: '03. Merge to main', fontSize: 13, fill: '#0f172a', stroke: 'none' },
      { id: 'ra-note', name: 'Footer Note', visible: true, kind: 'text', x: 36, y: 262, text: 'Protected main branch · Squash commits on merge · Tag releases on SemVer', fontSize: 12, fill: '#64748b', stroke: 'none' },
    ],
  };
}

export function createStarterRepoDiagramDoc(projectId?: string): SvgDocument {
  return {
    id: 'svg-repo-flow',
    title: 'Repo vs Local Flow',
    projectId,
    width: 760,
    height: 300,
    background: '#f8fafc',
    updatedAt: new Date().toISOString(),
    layers: [
      { id: 'rf-title', name: 'Heading', visible: true, kind: 'text', x: 36, y: 46, text: 'Workflow Routing: Push to GitHub or Handle Myself', fontSize: 18, fill: '#0f172a', stroke: 'none' },
      { id: 'rf-line-top', name: 'Repo Route Line', visible: true, kind: 'line', x: 220, y: 118, x2: 430, y2: 118, fill: 'none', stroke: '#2563eb', strokeWidth: 2.5 },
      { id: 'rf-line-bot', name: 'Local Route Line', visible: true, kind: 'line', x: 220, y: 210, x2: 430, y2: 210, fill: 'none', stroke: '#475569', strokeWidth: 2.5 },
      { id: 'rf-intake', name: 'Issue & Task Box', visible: true, kind: 'rect', x: 40, y: 112, width: 180, height: 104, rx: 10, fill: '#ffffff', stroke: '#cbd5e1', strokeWidth: 1.5 },
      { id: 'rf-repo', name: 'GitHub Repo Box', visible: true, kind: 'rect', x: 430, y: 84, width: 270, height: 68, rx: 10, fill: '#eff6ff', stroke: '#2563eb', strokeWidth: 1.5 },
      { id: 'rf-self', name: 'Handle Myself Box', visible: true, kind: 'rect', x: 430, y: 176, width: 270, height: 68, rx: 10, fill: '#f1f5f9', stroke: '#94a3b8', strokeWidth: 1.5 },
      { id: 'rf-txt-1', name: 'Intake Label', visible: true, kind: 'text', x: 64, y: 158, text: 'Task or Comment', fontSize: 14, fill: '#0f172a', stroke: 'none' },
      { id: 'rf-txt-2', name: 'Intake Sub', visible: true, kind: 'text', x: 64, y: 180, text: 'Bug, feature, PR note', fontSize: 12, fill: '#64748b', stroke: 'none' },
      { id: 'rf-txt-3', name: 'Repo Label', visible: true, kind: 'text', x: 454, y: 114, text: 'Repository Mode', fontSize: 14, fill: '#1e3a8a', stroke: 'none' },
      { id: 'rf-txt-4', name: 'Repo Sub', visible: true, kind: 'text', x: 454, y: 134, text: 'Track branch, issue & push via GitHub / gh', fontSize: 12, fill: '#475569', stroke: 'none' },
      { id: 'rf-txt-5', name: 'Self Label', visible: true, kind: 'text', x: 454, y: 206, text: 'Handle Myself Mode', fontSize: 14, fill: '#0f172a', stroke: 'none' },
      { id: 'rf-txt-6', name: 'Self Sub', visible: true, kind: 'text', x: 454, y: 226, text: 'Keep local scratchpads & personal checklists', fontSize: 12, fill: '#475569', stroke: 'none' },
    ],
  };
}

export function createStarterWorkspace(): WorkspaceState {
  return {
    githubProfile: null,
    githubEvents: [],
    theme: 'light',
    projects: [],
    tasks: [],
    activity: [],
    svgDocs: [createStarterRepoArchitectureDoc(), createStarterRepoDiagramDoc()],
  };
}

export function sanitizeLoadedWorkspace(raw: WorkspaceState): WorkspaceState {
  const legacyProjectIds = new Set(['proj-guitar-tele', 'proj-pedalboard', 'proj-github-hub']);
  const legacyDocIds = new Set(['svg-pedalboard-chain']);
  const rawProjects = (raw.projects ?? []).filter((p) => !legacyProjectIds.has(p.id));
  const syncedByName = new Map(
    rawProjects
      .filter((p) => p.isFromGitHub)
      .map((p) => [p.name.trim().toLowerCase(), p.id])
  );
  const remapIds = new Map<string, string>();
  const projects = rawProjects.filter((p) => {
    if (!p.isFromGitHub) {
      const matchId = syncedByName.get(p.name.trim().toLowerCase());
      if (matchId) {
        remapIds.set(p.id, matchId);
        return false;
      }
    }
    return true;
  });
  const validIds = new Set(projects.map((p) => p.id));
  const tasks = (raw.tasks ?? [])
    .map((t) => (remapIds.has(t.projectId) ? { ...t, projectId: remapIds.get(t.projectId)! } : t))
    .filter((t) => validIds.has(t.projectId));
  const activity = (raw.activity ?? [])
    .map((a) => (remapIds.has(a.projectId) ? { ...a, projectId: remapIds.get(a.projectId)! } : a))
    .filter((a) => validIds.has(a.projectId));
  const svgDocs = (raw.svgDocs ?? [])
    .filter((d) => !legacyDocIds.has(d.id))
    .map((d) =>
      d.id === 'svg-repo-flow' && d.layers.some((l) => (l.text ?? '').toLowerCase().includes('guitar'))
        ? createStarterRepoDiagramDoc()
        : d
    );

  return {
    githubProfile: raw.githubProfile ?? null,
    githubEvents: raw.githubEvents ?? [],
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    projects,
    tasks,
    activity,
    svgDocs: svgDocs.length > 0 ? svgDocs : [createStarterRepoArchitectureDoc(), createStarterRepoDiagramDoc()],
  };
}
