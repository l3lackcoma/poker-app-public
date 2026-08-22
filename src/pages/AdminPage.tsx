import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, BookOpen, ChevronDown, ChevronUp, Eye,
  FileText, Image as ImageIcon, KeyRound, Layers, Lightbulb, Play,
  Save, Settings, Shield, Sparkles, Trash2,
} from 'lucide-react';
import { getCurriculumGlobalModuleNumber } from '../content/model';
import { LANGUAGE_REGISTRY, type LanguageCode } from '../content/languages';
import type { BlockType, ContentBlock, CourseId, ModuleData } from '../types';
import { useAuth } from '../context/AuthContext';
import { useCourse } from '../context/CourseContext';
import { ModuleRenderer } from '../components/module/ModuleRenderer';
import { renderPokerText } from '../components/module/PokerText';
import { adminCourseRepository } from '../services/adminCourseRepository';
import {
  AdminCmsError,
  adminBaseFingerprint,
  emptyAdminLocalizedContent,
  getAdminTranslationStatus,
  type AdminBaseMetadata,
  type AdminLocalizedContent,
  type AdminModuleEditor,
  type AdminModuleListItem,
  type AdminTranslationStatus,
  type AdminValidationIssue,
} from '../services/adminCurriculumService';
import {
  ADMIN_NAVIGATION_REQUEST_EVENT,
  adminEditorFingerprint,
  createEditorBlock,
  deleteEditorBlock,
  hasUnsavedAdminChanges,
  infographicDataTextFromBlocks,
  materializeInfographicData,
  moveEditorBlock,
  previewModuleFromEditor,
  updateEditorBlock,
  type InfographicDataText,
} from '../admin/curriculumEditorState';

interface AdminPageProps {
  onNavigate: (view: string, params?: Record<string, string>) => void;
}

type SaveStatus = 'idle' | 'loading' | 'saving' | 'success' | 'error';
const INPUT = 'w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-start text-xs text-white focus:border-emerald-500 focus:outline-none';
const LABEL = 'mb-1 block text-[11px] font-semibold text-slate-400';
const STATUS_LABELS: Record<AdminTranslationStatus, string> = {
  UNTRANSLATED: 'Untranslated', DRAFT: 'Draft', PUBLISHED: 'Published',
  PUBLISHED_WITH_CHANGES: 'Published + Changes',
};

function statusClass(status: AdminTranslationStatus): string {
  if (status === 'PUBLISHED') return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300';
  if (status === 'PUBLISHED_WITH_CHANGES') return 'border-sky-500/40 bg-sky-500/10 text-sky-300';
  if (status === 'DRAFT') return 'border-amber-500/40 bg-amber-500/10 text-amber-300';
  return 'border-slate-700 bg-slate-800 text-slate-400';
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'The Admin CMS operation failed.';
}

export const AdminPage: React.FC<AdminPageProps> = ({ onNavigate }) => {
  const { isAdmin, isDemoMode } = useAuth();
  const { settings, updateCourseSettings } = useCourse();
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [courseFilter, setCourseFilter] = useState<'all' | CourseId>('all');
  const [modules, setModules] = useState<AdminModuleListItem[]>([]);
  const [selectedModuleId, setSelectedModuleId] = useState('beginner-01');
  const [editor, setEditor] = useState<AdminModuleEditor | null>(null);
  const [baseBuffer, setBaseBuffer] = useState<AdminBaseMetadata | null>(null);
  const [contentBuffer, setContentBuffer] = useState<AdminLocalizedContent>(emptyAdminLocalizedContent('beginner-01'));
  const [infographicDataText, setInfographicDataText] = useState<InfographicDataText>({});
  const [savedFingerprint, setSavedFingerprint] = useState('');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('loading');
  const [message, setMessage] = useState<string | null>(null);
  const [validationIssues, setValidationIssues] = useState<AdminValidationIssue[]>([]);
  const [previewModule, setPreviewModule] = useState<ModuleData | null>(null);
  const loadRequest = useRef(0);

  const dirty = Boolean(
    editor && baseBuffer && savedFingerprint &&
    hasUnsavedAdminChanges(savedFingerprint, baseBuffer, contentBuffer, infographicDataText)
  );
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const selectedLanguage = LANGUAGE_REGISTRY.find(({ code }) => code === language)!;

  const setLoadedEditor = (loaded: AdminModuleEditor) => {
    const dataText = infographicDataTextFromBlocks(loaded.content.blocks);
    setEditor(loaded);
    setBaseBuffer(loaded.baseMetadata);
    setContentBuffer(loaded.content);
    setInfographicDataText(dataText);
    setSavedFingerprint(adminEditorFingerprint(loaded.baseMetadata, loaded.content, dataText));
    setValidationIssues([]);
  };

  useEffect(() => {
    let cancelled = false;
    setMessage(null);
    adminCourseRepository.listModules(language).then((items) => {
      if (cancelled) return;
      setModules(items);
      if (!items.some(({ id }) => id === selectedModuleId) && items[0]) setSelectedModuleId(items[0].id);
    }).catch((error) => {
      if (cancelled) return;
      setSaveStatus('error');
      setMessage(errorMessage(error));
      setModules([]);
    });
    return () => { cancelled = true; };
  }, [language]);

  useEffect(() => {
    if (!selectedModuleId) return;
    const requestId = ++loadRequest.current;
    setSaveStatus('loading');
    setMessage(null);
    adminCourseRepository.loadEditor(selectedModuleId, language).then((loaded) => {
      if (loadRequest.current !== requestId) return;
      setLoadedEditor(loaded);
      setSaveStatus('idle');
    }).catch((error) => {
      if (loadRequest.current !== requestId) return;
      setEditor(null);
      setBaseBuffer(null);
      setSaveStatus('error');
      setMessage(errorMessage(error));
    });
  }, [language, selectedModuleId]);

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    const beforeNavigation = (event: Event) => {
      if (dirtyRef.current && !window.confirm('You have unsaved lesson changes. Leave the editor and discard them?')) {
        event.preventDefault();
      }
    };
    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener(ADMIN_NAVIGATION_REQUEST_EVENT, beforeNavigation);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener(ADMIN_NAVIGATION_REQUEST_EVENT, beforeNavigation);
    };
  }, []);

  const confirmDiscard = () => !dirty || window.confirm('You have unsaved lesson changes. Discard them and continue?');
  const handleSelectModule = (moduleId: string) => {
    if (moduleId === selectedModuleId || !confirmDiscard()) return;
    setSelectedModuleId(moduleId); setEditor(null); setBaseBuffer(null); setSavedFingerprint(''); setMessage(null);
  };
  const handleLanguageChange = (next: LanguageCode) => {
    if (next === language || !confirmDiscard()) return;
    setLanguage(next); setEditor(null); setBaseBuffer(null); setSavedFingerprint(''); setMessage(null);
  };
  const updateBlock = (index: number, patch: Record<string, unknown>) => {
    setContentBuffer((current) => ({
      ...current,
      blocks: updateEditorBlock(current.blocks, index, (block) => ({ ...block, ...patch }) as ContentBlock),
    }));
  };
  const handleAddBlock = (type: BlockType) => {
    const id = `${type}-${Date.now()}`;
    const block = createEditorBlock(type, id, contentBuffer.blocks.length + 1);
    setContentBuffer((current) => ({ ...current, blocks: [...current.blocks, block] }));
    if (type === 'infographic') setInfographicDataText((current) => ({ ...current, [id]: '{}' }));
  };

  const handleSaveDraft = async () => {
    if (!editor || !baseBuffer || saveStatus === 'saving') return;
    setSaveStatus('saving'); setMessage(null); setValidationIssues([]);
    const materialized = materializeInfographicData(contentBuffer.blocks, infographicDataText);
    if (materialized.errors.length) {
      setSaveStatus('error');
      setMessage('Infographic data contains invalid JSON. No curriculum data was written.');
      setValidationIssues(materialized.errors.map(({ blockId, message }) => ({ path: 'blocks.data', blockId, message })));
      return;
    }
    const normalizedContent = { ...contentBuffer, blocks: materialized.blocks };
    try {
      const result = await adminCourseRepository.saveDraft({
        moduleId: editor.base.id, language, baseMetadata: baseBuffer,
        baseFingerprint: editor.baseFingerprint, content: normalizedContent,
        expectedRevisionId: editor.expectedRevisionId,
        expectedNextRevisionNumber: editor.expectedNextRevisionNumber,
      });
      const nextEditor: AdminModuleEditor = {
        ...editor, base: { ...editor.base, ...baseBuffer }, baseMetadata: baseBuffer,
        baseFingerprint: result.baseFingerprint, content: normalizedContent,
        descriptor: result.descriptor, status: result.status,
        loadedRevisionId: result.revisionId, loadedFrom: 'draft',
        expectedRevisionId: result.revisionId,
        expectedPublishedRevisionId: result.descriptor.publishedRevisionId,
        expectedNextRevisionNumber: result.descriptor.nextRevisionNumber,
      };
      setEditor(nextEditor);
      setContentBuffer(normalizedContent);
      setSavedFingerprint(adminEditorFingerprint(baseBuffer, normalizedContent, infographicDataText));
      setModules((current) => current.map((module) => module.id === editor.base.id ? {
        ...module, ...baseBuffer, title: normalizedContent.title, status: result.status,
        draftRevisionId: result.revisionId,
        publishedRevisionId: result.descriptor.publishedRevisionId,
        hasUnpublishedChanges: result.descriptor.hasUnpublishedChanges,
      } : module));
      setSaveStatus('success'); setMessage(`Draft revision ${result.revisionId} saved and verified.`);
    } catch (error) {
      setSaveStatus('error'); setMessage(errorMessage(error));
      setValidationIssues(error instanceof AdminCmsError ? error.issues : []);
    }
  };

  const handlePublish = async () => {
    if (!editor?.descriptor?.draftRevisionId || !baseBuffer) return;
    if (dirty) { setSaveStatus('error'); setMessage('Save the current editor changes before publishing.'); return; }
    setSaveStatus('saving'); setMessage(null);
    try {
      await adminCourseRepository.publishLanguage({
        moduleId: editor.base.id, language,
        expectedDraftRevisionId: editor.descriptor.draftRevisionId,
      });
      const revisionId = editor.descriptor.draftRevisionId;
      const nextBase = { ...baseBuffer, lifecycle: 'active' as const };
      const nextDescriptor = { ...editor.descriptor, publishedRevisionId: revisionId, hasUnpublishedChanges: false };
      const nextBaseDocument = {
        ...editor.base, lifecycle: 'active' as const,
        publishedLanguages: Array.from(new Set([...editor.base.publishedLanguages, language])),
        publishedCatalog: { ...editor.base.publishedCatalog, [language]: {
          revisionId, title: contentBuffer.title, description: contentBuffer.description,
          slug: contentBuffer.slug,
          hasInteractive: contentBuffer.blocks.some((block) => block.type === 'interactive-example'),
        } },
      };
      const nextFingerprint = adminEditorFingerprint(nextBase, contentBuffer, infographicDataText);
      setBaseBuffer(nextBase); setSavedFingerprint(nextFingerprint);
      setEditor({ ...editor, base: nextBaseDocument, baseMetadata: nextBase,
        baseFingerprint: adminBaseFingerprint(nextBase), descriptor: nextDescriptor,
        status: 'PUBLISHED', expectedPublishedRevisionId: revisionId });
      setModules((current) => current.map((module) => module.id === editor.base.id ? {
        ...module, lifecycle: 'active', title: contentBuffer.title, status: 'PUBLISHED',
        publishedRevisionId: revisionId, hasUnpublishedChanges: false,
      } : module));
      setSaveStatus('success'); setMessage(`${editor.base.id}/${language} is now published.`);
    } catch (error) { setSaveStatus('error'); setMessage(errorMessage(error)); }
  };

  const handleUnpublish = async () => {
    const publishedRevisionId = editor?.descriptor?.publishedRevisionId;
    if (!editor || !publishedRevisionId) return;
    if (!window.confirm(`Unpublish ${editor.base.id}/${language}? Students will immediately lose access to this language.`)) return;
    setSaveStatus('saving'); setMessage(null);
    try {
      await adminCourseRepository.unpublishLanguage({ moduleId: editor.base.id, language, expectedPublishedRevisionId: publishedRevisionId });
      const nextDescriptor = { ...editor.descriptor!, publishedRevisionId: null, hasUnpublishedChanges: editor.descriptor?.draftRevisionId !== null };
      const nextStatus = getAdminTranslationStatus(nextDescriptor);
      setEditor({ ...editor, base: {
        ...editor.base,
        publishedLanguages: editor.base.publishedLanguages.filter((candidate) => candidate !== language),
        publishedCatalog: Object.fromEntries(Object.entries(editor.base.publishedCatalog).filter(([key]) => key !== language)),
      }, descriptor: nextDescriptor, status: nextStatus, expectedPublishedRevisionId: null });
      setModules((current) => current.map((module) => module.id === editor.base.id ? {
        ...module, status: nextStatus, publishedRevisionId: null,
        hasUnpublishedChanges: nextDescriptor.hasUnpublishedChanges,
      } : module));
      setSaveStatus('success'); setMessage(`${editor.base.id}/${language} was unpublished. Revision history was preserved.`);
    } catch (error) { setSaveStatus('error'); setMessage(errorMessage(error)); }
  };

  const handlePreview = () => {
    if (!baseBuffer) return;
    const materialized = materializeInfographicData(contentBuffer.blocks, infographicDataText);
    if (materialized.errors.length) { setSaveStatus('error'); setMessage('Fix infographic JSON before previewing this draft.'); return; }
    setPreviewModule(previewModuleFromEditor(baseBuffer, language, contentBuffer, materialized.blocks));
  };
  const handleToggleProgression = async (key: 'beginnerSequential' | 'advancedSequential') => {
    try { await updateCourseSettings({ ...settings, [key]: !settings[key] }); }
    catch (error) { setSaveStatus('error'); setMessage(`Progression setting save failed: ${errorMessage(error)}`); }
  };
  const filteredModules = useMemo(() => modules.filter((module) => courseFilter === 'all' || module.courseId === courseFilter), [courseFilter, modules]);

  if (!isAdmin) return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center">
      <div className="rounded-2xl border border-rose-500/30 bg-slate-900/80 p-8 shadow-xl">
        <Shield className="mx-auto h-12 w-12 text-rose-400" />
        <h2 className="mt-5 text-2xl font-bold text-slate-100">Administrator Access Required</h2>
        <p className="mt-3 text-sm text-slate-400">A Firebase custom claim of <code className="text-amber-400">admin: true</code> is required.</p>
        <button onClick={() => onNavigate('dashboard')} className="mt-7 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white">Return to Dashboard</button>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-6 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-bold text-amber-400"><Shield className="h-3.5 w-3.5" /> Multilingual Content Management</span>
          <h1 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">Curriculum Administration & Block Editor</h1>
          <p className="mt-1 text-xs text-slate-400">Edit stable module metadata and one language-specific immutable draft at a time.</p>
          {isDemoMode && <p className="mt-2 text-[11px] font-semibold text-sky-300">Isolated demo revision store — no production Firestore writes.</p>}
        </div>
        <button onClick={() => onNavigate('dashboard')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300"><ArrowLeft className="h-3.5 w-3.5" /> Dashboard</button>
      </header>

      <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#161B22] p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-white"><Settings className="h-4 w-4 text-emerald-400" /> Course Progression Settings</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {([['beginnerSequential', 'Beginner Sequential Unlock', '30'], ['advancedSequential', 'Advanced Sequential Unlock', '40']] as const).map(([key, label, count]) => (
            <div key={key} className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0D1117] p-4">
              <div><div className="text-sm font-bold text-slate-200">{label}</div><div className="text-xs text-slate-400">{settings[key] ? 'Sequential completion required' : `All ${count} modules open`}</div></div>
              <button onClick={() => handleToggleProgression(key)} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${settings[key] ? 'border border-amber-500/40 bg-amber-500/20 text-amber-300' : 'bg-slate-800 text-slate-400'}`}>{settings[key] ? 'Enabled' : 'Disabled'}</button>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-12">
        <aside className="space-y-4 lg:col-span-4">
          <div className="flex items-center justify-between"><h3 className="text-sm font-bold text-white">Stable Modules ({modules.length})</h3><span className="text-[10px] text-slate-500">No lesson blocks loaded</span></div>
          <div className="flex gap-1 rounded-lg border border-slate-800 bg-[#161B22] p-1 text-xs">
            {(['all', 'beginner', 'advanced', 'tournament', 'cash', 'live'] as const).map((filter) => <button key={filter} onClick={() => setCourseFilter(filter)} className={`flex-1 rounded py-1 font-semibold capitalize ${courseFilter === filter ? 'border border-slate-700 bg-[#0D1117] text-white' : 'text-slate-400'}`}>{filter}</button>)}
          </div>
          <div className="max-h-[700px] space-y-1.5 overflow-y-auto rounded-xl border border-slate-800 bg-[#161B22] p-2">
            {filteredModules.map((module) => (
              <button key={module.id} onClick={() => handleSelectModule(module.id)} className={`w-full rounded-lg p-2.5 text-start text-xs ${selectedModuleId === module.id ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'text-slate-300 hover:bg-[#0D1117]'}`}>
                <div className="flex items-center justify-between gap-2"><span className="min-w-0 truncate font-semibold"><span className="me-2 font-mono text-slate-500">{String(getCurriculumGlobalModuleNumber(module.courseId, module.moduleNumber)).padStart(2, '0')}</span>{renderPokerText(module.title, `${module.id}-admin-title`)}</span><span className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase ${statusClass(module.status)}`}>{STATUS_LABELS[module.status]}</span></div>
                <div className="mt-1 font-mono text-[10px] text-slate-500">{module.id}</div>
              </button>
            ))}
            {!filteredModules.length && <div className="p-6 text-center text-xs text-slate-500">No revision-model modules found.</div>}
          </div>
        </aside>

        <main className="space-y-6 lg:col-span-8">
          <section className="rounded-2xl border border-slate-800 bg-[#161B22] p-6">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-4 sm:flex-row sm:items-center">
              <div><div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Module: {editor?.base.id ?? selectedModuleId}</div><div className="mt-1 flex flex-wrap items-center gap-2"><span className="text-sm font-bold text-white">Language:</span><span className="text-sm text-slate-300">{selectedLanguage.label}</span>{editor && <span className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${statusClass(editor.status)}`}>{STATUS_LABELS[editor.status]}</span>}{dirty && <span className="text-[10px] font-bold text-amber-300">Unsaved changes</span>}</div></div>
              <select value={language} onChange={(event) => handleLanguageChange(event.target.value as LanguageCode)} className="rounded-lg border border-slate-700 bg-[#0D1117] px-3 py-2 text-xs font-semibold text-white" aria-label="Curriculum language">{LANGUAGE_REGISTRY.map((item) => <option key={item.code} value={item.code}>{item.label} ({item.code})</option>)}</select>
            </div>

            {message && <div className={`mt-4 rounded-lg border p-3 text-xs font-semibold ${saveStatus === 'error' ? 'border-rose-500/50 bg-rose-950/60 text-rose-300' : 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300'}`}>{message}</div>}
            {validationIssues.length > 0 && <ul className="mt-3 space-y-1 rounded-lg border border-rose-900/60 bg-rose-950/30 p-3 text-[11px] text-rose-300">{validationIssues.map((issue, index) => <li key={`${issue.path}-${index}`}><span className="font-mono text-rose-200">{issue.path || 'module'}{issue.blockId ? ` (${issue.blockId})` : ''}:</span> {issue.message}</li>)}</ul>}
            {saveStatus === 'loading' && <div className="p-10 text-center text-sm text-slate-400">Loading selected translation…</div>}

            {editor && baseBuffer && saveStatus !== 'loading' && <div lang={language} dir={selectedLanguage.direction} className="mt-6 space-y-6 text-start">
              <section dir="ltr" className="space-y-3 rounded-xl border border-slate-800 bg-[#0D1117] p-4 text-start">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Stable Module Metadata</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label><span className={LABEL}>Stable ID</span><input value={baseBuffer.id} readOnly className={`${INPUT} text-slate-500`} /></label>
                  <label><span className={LABEL}>Course / Module</span><input value={`${baseBuffer.courseId} / ${baseBuffer.moduleNumber}`} readOnly className={`${INPUT} text-slate-500`} /></label>
                  <label><span className={LABEL}>Access</span><input value={baseBuffer.access} readOnly className={`${INPUT} text-slate-500`} /></label>
                  <label><span className={LABEL}>Stable Order</span><input value={baseBuffer.order} readOnly className={`${INPUT} text-slate-500`} /></label>
                  <label><span className={LABEL}>Estimated Minutes</span><input type="number" min={1} max={480} value={baseBuffer.estimatedMinutes} onChange={(event) => setBaseBuffer({ ...baseBuffer, estimatedMinutes: Number(event.target.value) })} className={INPUT} /></label>
                  <label><span className={LABEL}>Difficulty</span><select value={baseBuffer.difficulty} onChange={(event) => setBaseBuffer({ ...baseBuffer, difficulty: event.target.value as AdminBaseMetadata['difficulty'] })} className={INPUT}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
                  <label><span className={LABEL}>Lifecycle</span><select value={baseBuffer.lifecycle} onChange={(event) => setBaseBuffer({ ...baseBuffer, lifecycle: event.target.value as AdminBaseMetadata['lifecycle'] })} className={INPUT}><option value="draft">Draft</option><option value="active">Active</option><option value="archived">Archived</option></select></label>
                </div>
              </section>

              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Localized {selectedLanguage.label} Content</h3>
                <input value={contentBuffer.title} onChange={(event) => setContentBuffer({ ...contentBuffer, title: event.target.value })} placeholder="Module title" className={`${INPUT} text-base font-bold`} />
                <textarea rows={2} value={contentBuffer.description} onChange={(event) => setContentBuffer({ ...contentBuffer, description: event.target.value })} placeholder="Module description" className={INPUT} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <label><span className={LABEL}>Localized Slug</span><input value={contentBuffer.slug} onChange={(event) => setContentBuffer({ ...contentBuffer, slug: event.target.value })} className={INPUT} /></label>
                  <label><span className={LABEL}>Tags (comma-separated)</span><input value={contentBuffer.tags.join(', ')} onChange={(event) => setContentBuffer({ ...contentBuffer, tags: event.target.value.split(',').map((tag) => tag.trim()).filter(Boolean) })} className={INPUT} /></label>
                </div>
              </section>

              <div className="flex flex-wrap items-center gap-2 border-y border-slate-800 py-4">
                <button onClick={handlePreview} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1117] px-3 py-2 text-xs font-bold text-slate-200"><Eye className="h-3.5 w-3.5 text-sky-400" /> Preview Draft</button>
                <button onClick={handleSaveDraft} disabled={!dirty || saveStatus === 'saving'} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-900 disabled:opacity-40"><Save className="h-3.5 w-3.5" /> {saveStatus === 'saving' ? 'Saving…' : 'Save Draft'}</button>
                <button onClick={handlePublish} disabled={dirty || saveStatus === 'saving' || !editor.descriptor?.draftRevisionId || editor.status === 'PUBLISHED'} className="rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-xs font-bold text-emerald-300 disabled:opacity-40">Publish {language.toUpperCase()}</button>
                <button onClick={handleUnpublish} disabled={saveStatus === 'saving' || !editor.descriptor?.publishedRevisionId} className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs font-bold text-rose-300 disabled:opacity-40">Unpublish {language.toUpperCase()}</button>
              </div>

              <section className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">Add Content Block</div>
                <div className="flex flex-wrap gap-1.5">
                  {([['heading', Layers], ['text', FileText], ['image', ImageIcon], ['infographic', Sparkles], ['interactive-example', Play], ['poker-tip', Lightbulb], ['warning', AlertTriangle], ['key-concept', KeyRound], ['summary', BookOpen], ['divider', ChevronDown]] as const).map(([type, Icon]) => <button key={type} onClick={() => handleAddBlock(type)} className="inline-flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs text-slate-300"><Icon className="h-3 w-3 text-emerald-400" /> {type}</button>)}
                </div>
              </section>

              <div className="space-y-4">
                {contentBuffer.blocks.map((block, index) => <article key={block.id} className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-2"><span className="font-mono text-xs text-slate-500">#{index + 1}</span><span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-bold uppercase text-slate-300">{block.type}</span><span className="font-mono text-[9px] text-slate-600">{block.id}</span></div>
                    <div className="flex items-center gap-1"><button onClick={() => setContentBuffer({ ...contentBuffer, blocks: moveEditorBlock(contentBuffer.blocks, index, 'up') })} disabled={index === 0} className="p-1 text-slate-400 disabled:opacity-30"><ChevronUp className="h-4 w-4" /></button><button onClick={() => setContentBuffer({ ...contentBuffer, blocks: moveEditorBlock(contentBuffer.blocks, index, 'down') })} disabled={index === contentBuffer.blocks.length - 1} className="p-1 text-slate-400 disabled:opacity-30"><ChevronDown className="h-4 w-4" /></button><button onClick={() => setContentBuffer({ ...contentBuffer, blocks: deleteEditorBlock(contentBuffer.blocks, index) })} className="ms-2 p-1 text-rose-400"><Trash2 className="h-4 w-4" /></button></div>
                  </div>
                  {block.type === 'heading' && <div className="grid gap-2 sm:grid-cols-3"><label><span className={LABEL}>Level</span><select value={block.level} onChange={(e) => updateBlock(index, { level: Number(e.target.value) })} className={INPUT}><option value={1}>H1</option><option value={2}>H2</option><option value={3}>H3</option></select></label><label><span className={LABEL}>Title</span><input value={block.title} onChange={(e) => updateBlock(index, { title: e.target.value })} className={INPUT} /></label><label><span className={LABEL}>Subtitle</span><input value={block.subtitle ?? ''} onChange={(e) => updateBlock(index, { subtitle: e.target.value || undefined })} className={INPUT} /></label></div>}
                  {block.type === 'text' && <label><span className={LABEL}>Text Content</span><textarea rows={5} value={block.content} onChange={(e) => updateBlock(index, { content: e.target.value })} className={INPUT} /></label>}
                  {block.type === 'image' && <div className="grid gap-2 sm:grid-cols-2"><label><span className={LABEL}>Safe Asset / HTTPS Source</span><input value={block.src} onChange={(e) => updateBlock(index, { src: e.target.value })} className={INPUT} /></label><label><span className={LABEL}>Alternative Text</span><input value={block.alt} onChange={(e) => updateBlock(index, { alt: e.target.value })} className={INPUT} /></label><label className="sm:col-span-2"><span className={LABEL}>Caption</span><input value={block.caption ?? ''} onChange={(e) => updateBlock(index, { caption: e.target.value || undefined })} className={INPUT} /></label></div>}
                  {block.type === 'infographic' && <div className="grid gap-2 sm:grid-cols-2"><label><span className={LABEL}>Variant</span><select value={block.infographicType} onChange={(e) => updateBlock(index, { infographicType: e.target.value })} className={INPUT}><option value="hand_ranks">Hand Ranks</option><option value="positions_table">Positions Table</option><option value="pot_odds_matrix">Pot Odds Matrix</option><option value="range_chart">Range Chart</option><option value="custom">Custom</option></select></label><label><span className={LABEL}>Title</span><input value={block.title} onChange={(e) => updateBlock(index, { title: e.target.value })} className={INPUT} /></label><label><span className={LABEL}>Optional Asset Source</span><input value={block.src ?? ''} onChange={(e) => updateBlock(index, { src: e.target.value || undefined })} className={INPUT} /></label><label><span className={LABEL}>Asset Alt Text</span><input value={block.alt ?? ''} onChange={(e) => updateBlock(index, { alt: e.target.value || undefined })} className={INPUT} /></label><label className="sm:col-span-2"><span className={LABEL}>Schema Data (JSON object)</span><textarea rows={4} value={infographicDataText[block.id] ?? '{}'} onChange={(e) => setInfographicDataText({ ...infographicDataText, [block.id]: e.target.value })} className={`${INPUT} font-mono`} /></label></div>}
                  {block.type === 'interactive-example' && <div className="grid gap-2 sm:grid-cols-2"><label><span className={LABEL}>Example ID</span><input value={block.exampleId} onChange={(e) => updateBlock(index, { exampleId: e.target.value })} className={INPUT} /></label><label><span className={LABEL}>Trusted /interactive/ Path</span><input value={block.htmlPath} onChange={(e) => updateBlock(index, { htmlPath: e.target.value })} className={`${INPUT} font-mono`} /></label><label><span className={LABEL}>Title</span><input value={block.title} onChange={(e) => updateBlock(index, { title: e.target.value })} className={INPUT} /></label><label><span className={LABEL}>Height</span><input type="number" value={block.height ?? 520} onChange={(e) => updateBlock(index, { height: Number(e.target.value) })} className={INPUT} /></label><label className="sm:col-span-2"><span className={LABEL}>Description</span><input value={block.description} onChange={(e) => updateBlock(index, { description: e.target.value })} className={INPUT} /></label></div>}
                  {block.type === 'poker-tip' && <div className="grid gap-2 sm:grid-cols-2"><label><span className={LABEL}>Title</span><input value={block.title ?? ''} onChange={(e) => updateBlock(index, { title: e.target.value || undefined })} className={INPUT} /></label><label><span className={LABEL}>Author Note</span><input value={block.authorNote ?? ''} onChange={(e) => updateBlock(index, { authorNote: e.target.value || undefined })} className={INPUT} /></label><label className="sm:col-span-2"><span className={LABEL}>Tip</span><textarea rows={3} value={block.tip} onChange={(e) => updateBlock(index, { tip: e.target.value })} className={INPUT} /></label></div>}
                  {block.type === 'warning' && <div className="grid gap-2 sm:grid-cols-2"><label><span className={LABEL}>Title</span><input value={block.title ?? ''} onChange={(e) => updateBlock(index, { title: e.target.value || undefined })} className={INPUT} /></label><label><span className={LABEL}>Message</span><input value={block.message} onChange={(e) => updateBlock(index, { message: e.target.value })} className={INPUT} /></label></div>}
                  {block.type === 'key-concept' && <div className="grid gap-2 sm:grid-cols-2"><label><span className={LABEL}>Concept</span><input value={block.concept} onChange={(e) => updateBlock(index, { concept: e.target.value })} className={INPUT} /></label><label><span className={LABEL}>Takeaway</span><input value={block.takeaway} onChange={(e) => updateBlock(index, { takeaway: e.target.value })} className={INPUT} /></label></div>}
                  {block.type === 'summary' && <div className="grid gap-2 sm:grid-cols-2"><label><span className={LABEL}>Title</span><input value={block.title ?? ''} onChange={(e) => updateBlock(index, { title: e.target.value || undefined })} className={INPUT} /></label><label><span className={LABEL}>Bullets (one per line)</span><textarea rows={4} value={block.bullets.join('\n')} onChange={(e) => updateBlock(index, { bullets: e.target.value.split('\n') })} className={INPUT} /></label></div>}
                  {block.type === 'divider' && <label><span className={LABEL}>Style</span><select value={block.style ?? 'subtle'} onChange={(e) => updateBlock(index, { style: e.target.value })} className={INPUT}><option value="subtle">Subtle</option><option value="line">Line</option><option value="cards">Cards</option></select></label>}
                </article>)}
              </div>
            </div>}
          </section>
        </main>
      </div>

      {previewModule && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"><div lang={language} dir={selectedLanguage.direction} className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-6 text-start shadow-2xl sm:p-8"><div className="mb-6 flex items-center justify-between border-b border-slate-800 pb-4"><div><h3 className="text-lg font-bold text-white">Draft Preview: {renderPokerText(previewModule.title, `${previewModule.id}-preview-title`)}</h3><p className="text-[11px] text-amber-300">Admin-only local editor buffer — nothing was written or published.</p></div><button onClick={() => setPreviewModule(null)} className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200">Close Preview</button></div><ModuleRenderer module={previewModule} /></div></div>}
    </div>
  );
};
