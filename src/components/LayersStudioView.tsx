import { useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type { SvgDocument, SvgLayerItem, SvgLayerKind } from '../types';
import {
  createId,
  createStarterRepoArchitectureDoc,
  createStarterRepoDiagramDoc,
  serializeSvgDocument,
} from '../lib/workspaceData';

interface LayersStudioViewProps {
  docs: SvgDocument[];
  onChangeDocs: (docs: SvgDocument[]) => void;
}

export function LayersStudioView({ docs, onChangeDocs }: LayersStudioViewProps) {
  const [activeId, setActiveId] = useState(docs[0]?.id ?? '');
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    docs[0]?.layers[0]?.id ?? null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeDoc = docs.find((d) => d.id === activeId) ?? docs[0] ?? null;
  const selectedLayer = activeDoc?.layers.find((l) => l.id === selectedLayerId) ?? null;

  const updateActiveDoc = (updater: (doc: SvgDocument) => SvgDocument) => {
    if (!activeDoc) return;
    onChangeDocs(
      docs.map((d) =>
        d.id === activeDoc.id ? { ...updater(d), updatedAt: new Date().toISOString() } : d
      )
    );
  };

  const handleUpdateLayer = (layerId: string, patch: Partial<SvgLayerItem>) => {
    updateActiveDoc((doc) => ({
      ...doc,
      layers: doc.layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l)),
    }));
  };

  const handleMoveLayer = (index: number, direction: -1 | 1) => {
    updateActiveDoc((doc) => {
      const next = [...doc.layers];
      const target = index + direction;
      if (target < 0 || target >= next.length) return doc;
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return { ...doc, layers: next };
    });
  };

  const handleAddLayer = (kind: SvgLayerKind) => {
    const id = createId('layer');
    const newLayer: SvgLayerItem =
      kind === 'rect'
        ? { id, name: 'Service Box', visible: true, kind, x: 80, y: 80, width: 140, height: 72, rx: 10, fill: '#eff6ff', stroke: '#2563eb', strokeWidth: 1.5 }
        : kind === 'circle'
          ? { id, name: 'Node', visible: true, kind, x: 180, y: 150, radius: 18, fill: '#0f172a', stroke: '#475569', strokeWidth: 1.5 }
          : kind === 'line'
            ? { id, name: 'Connector', visible: true, kind, x: 60, y: 200, x2: 260, y2: 200, fill: 'none', stroke: '#475569', strokeWidth: 2.5 }
            : { id, name: 'Label', visible: true, kind, x: 90, y: 118, text: 'Edit label text', fontSize: 15, fill: '#0f172a', stroke: 'none' };
    updateActiveDoc((doc) => ({ ...doc, layers: [...doc.layers, newLayer] }));
    setSelectedLayerId(id);
  };

  const handleDeleteLayer = (layerId: string) => {
    updateActiveDoc((doc) => ({
      ...doc,
      layers: doc.layers.filter((l) => l.id !== layerId),
    }));
    if (selectedLayerId === layerId) setSelectedLayerId(null);
  };

  const handleNewPreset = (preset: 'arch' | 'flow') => {
    const created =
      preset === 'arch'
        ? { ...createStarterRepoArchitectureDoc(), id: createId('svg'), title: 'Repository Architecture' }
        : { ...createStarterRepoDiagramDoc(), id: createId('svg'), title: 'Repo Workflow Map' };
    onChangeDocs([created, ...docs]);
    setActiveId(created.id);
    setSelectedLayerId(created.layers[0]?.id ?? null);
  };

  const handleImportSvg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result ?? '');
      const clean = DOMPurify.sanitize(raw, { USE_PROFILES: { svg: true } });
      if (!clean.includes('<svg')) return;
      const importedDoc: SvgDocument = {
        id: createId('svg-import'),
        title: file.name.replace(/\.svg$/i, ''),
        width: 760,
        height: 360,
        background: '#ffffff',
        layers: [],
        importedSvg: clean,
        updatedAt: new Date().toISOString(),
      };
      onChangeDocs([importedDoc, ...docs]);
      setActiveId(importedDoc.id);
      setSelectedLayerId(null);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportSvg = () => {
    if (!activeDoc) return;
    const svgString = serializeSvgDocument(activeDoc);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeDoc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'diagram'}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const renderedSvg = activeDoc ? serializeSvgDocument(activeDoc) : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Architecture Diagrams
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Build, edit, reorder, and export layered SVG architecture and branch workflow diagrams for your repository READMEs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input ref={fileInputRef} type="file" accept=".svg,image/svg+xml" onChange={handleImportSvg} className="hidden" />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Import SVG
          </button>
          <button
            type="button"
            onClick={handleExportSvg}
            disabled={!activeDoc}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 px-3.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-500 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export .svg
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
          {docs.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => {
                setActiveId(doc.id);
                setSelectedLayerId(doc.layers[0]?.id ?? null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                activeDoc?.id === doc.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {doc.title}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleNewPreset('arch')}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            + Architecture template
          </button>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">|</span>
          <button
            type="button"
            onClick={() => handleNewPreset('flow')}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            + Workflow template
          </button>
        </div>
      </div>

      {activeDoc && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 overflow-hidden">
              <div
                className="w-full overflow-x-auto [&_svg]:w-full [&_svg]:h-auto [&_svg]:max-h-[420px] [&_svg]:rounded-lg [&_svg]:border [&_svg]:border-slate-200 dark:[&_svg]:border-slate-800"
                dangerouslySetInnerHTML={{ __html: renderedSvg }}
              />
            </div>

            {!activeDoc.importedSvg && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500 mr-1">Add layer:</span>
                {(['rect', 'circle', 'line', 'text'] as SvgLayerKind[]).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => handleAddLayer(kind)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 capitalize cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    {kind}
                  </button>
                ))}
              </div>
            )}
          </div>

          <aside className="lg:col-span-4 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Layers ({activeDoc.layers.length})
                </h2>
                <input
                  type="color"
                  aria-label="Canvas background color"
                  value={activeDoc.background}
                  onChange={(e) => updateActiveDoc((doc) => ({ ...doc, background: e.target.value }))}
                  className="h-6 w-8 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                />
              </div>

              {activeDoc.importedSvg ? (
                <p className="p-4 text-xs text-slate-500">Imported SVG is sanitized and ready to export.</p>
              ) : (
                <ul className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {activeDoc.layers.map((layer, index) => (
                    <li
                      key={layer.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 text-xs ${
                        selectedLayerId === layer.id ? 'bg-blue-50 dark:bg-blue-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedLayerId(layer.id)}
                        className="flex-1 truncate text-left font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        {layer.name}
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button type="button" onClick={() => handleMoveLayer(index, -1)} aria-label="Move layer up" className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer">
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => handleMoveLayer(index, 1)} aria-label="Move layer down" className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer">
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => handleUpdateLayer(layer.id, { visible: !layer.visible })} aria-label={layer.visible ? 'Hide layer' : 'Show layer'} className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer">
                          {layer.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        </button>
                        <button type="button" onClick={() => handleDeleteLayer(layer.id)} aria-label={`Delete ${layer.name}`} className="p-1 text-slate-400 hover:text-red-600 cursor-pointer">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {selectedLayer && !activeDoc.importedSvg && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Edit Layer: {selectedLayer.name}
                </h3>
                <input
                  type="text"
                  value={selectedLayer.name}
                  onChange={(e) => handleUpdateLayer(selectedLayer.id, { name: e.target.value })}
                  className="h-8 w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
                />
                {selectedLayer.kind === 'text' && (
                  <input
                    type="text"
                    value={selectedLayer.text ?? ''}
                    onChange={(e) => handleUpdateLayer(selectedLayer.id, { text: e.target.value })}
                    className="h-8 w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
                  />
                )}
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="number"
                    value={selectedLayer.x}
                    onChange={(e) => handleUpdateLayer(selectedLayer.id, { x: Number(e.target.value) })}
                    aria-label="X position"
                    className="h-8 w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs font-mono"
                  />
                  <input
                    type="number"
                    value={selectedLayer.y}
                    onChange={(e) => handleUpdateLayer(selectedLayer.id, { y: Number(e.target.value) })}
                    aria-label="Y position"
                    className="h-8 w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {selectedLayer.kind !== 'line' && (
                    <input
                      type="color"
                      aria-label="Fill color"
                      value={selectedLayer.fill.startsWith('#') ? selectedLayer.fill : '#0f172a'}
                      onChange={(e) => handleUpdateLayer(selectedLayer.id, { fill: e.target.value })}
                      className="h-8 w-full rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                    />
                  )}
                  {selectedLayer.kind !== 'text' && (
                    <input
                      type="color"
                      aria-label="Stroke color"
                      value={selectedLayer.stroke.startsWith('#') ? selectedLayer.stroke : '#475569'}
                      onChange={(e) => handleUpdateLayer(selectedLayer.id, { stroke: e.target.value })}
                      className="h-8 w-full rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                    />
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
