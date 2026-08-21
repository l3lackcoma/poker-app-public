import React, { useEffect, useState } from 'react';
import {
  Shield,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Eye,
  Save,
  RotateCcw,
  Layers,
  Sparkles,
  Settings,
  BookOpen,
  ArrowLeft,
  Check,
  Play,
  Image as ImageIcon,
  AlertTriangle,
  Lightbulb,
  KeyRound,
  FileText,
} from 'lucide-react';
import { useCourse } from '../context/CourseContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  CourseId,
  ModuleData,
  ContentBlock,
  BlockType,
  TextBlockData,
  HeadingBlockData,
  ImageBlockData,
  InfographicBlockData,
  InteractiveExampleBlockData,
  PokerTipBlockData,
  WarningBlockData,
  KeyConceptBlockData,
  SummaryBlockData,
} from '../types';
import { resetModulesToDefault } from '../services/storageService';
import { courseRepository } from '../services/courseRepository';
import { isLiveFirebase } from '../services/firebase';
import { ModuleRenderer } from '../components/module/ModuleRenderer';

interface AdminPageProps {
  onNavigate: (view: string, params?: Record<string, string>) => void;
}

export const AdminPage: React.FC<AdminPageProps> = ({ onNavigate }) => {
  const {
    modules,
    loadModule,
    settings,
    updateCourseSettings,
    updateModuleContentBlocks,
    updateModuleMeta,
    addNewModule,
    refreshData,
  } = useCourse();
  const { isAdmin } = useAuth();
  const { t } = useLanguage();

  const [selectedModuleId, setSelectedModuleId] = useState<string>(modules[0]?.id || 'beginner-01');
  const [courseFilter, setCourseFilter] = useState<CourseId | 'all'>('all');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [syncingFirestore, setSyncingFirestore] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const activeSummary = modules.find((module) => module.id === selectedModuleId);
  const [activeModule, setActiveModule] = useState<ModuleData | null>(null);
  const [blocksBuffer, setBlocksBuffer] = useState<ContentBlock[]>([]);
  const [titleBuffer, setTitleBuffer] = useState<string>('');
  const [descBuffer, setDescBuffer] = useState<string>('');
  const [difficultyBuffer, setDifficultyBuffer] = useState<'beginner' | 'intermediate' | 'advanced'>(
    'beginner'
  );
  const [estMinutesBuffer, setEstMinutesBuffer] = useState<number>(15);
  const [publishedBuffer, setPublishedBuffer] = useState<boolean>(true);

  useEffect(() => {
    if (!modules.some((module) => module.id === selectedModuleId) && modules[0]) {
      setSelectedModuleId(modules[0].id);
    }
  }, [modules, selectedModuleId]);

  useEffect(() => {
    let cancelled = false;
    if (!activeSummary) return;
    setActiveModule(null);

    loadModule(activeSummary.id)
      .then((module) => {
        if (cancelled || !module) return;
        setActiveModule(module);
        setTitleBuffer(module.title);
        setDescBuffer(module.description || '');
        setDifficultyBuffer(
          module.difficulty === 'intermediate' || module.difficulty === 'advanced'
            ? module.difficulty
            : 'beginner'
        );
        setEstMinutesBuffer(module.estimatedMinutes || 15);
        setPublishedBuffer(module.isPublished ?? module.published ?? true);
        setBlocksBuffer([...module.blocks]);
      })
      .catch((error) => {
        if (!cancelled) {
          setSaveStatus('error');
          setSaveError(
            error instanceof Error ? error.message : 'Unable to load this module revision.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeSummary, loadModule]);

  // Sync buffer when selecting another module
  const handleSelectModule = (modId: string) => {
    setSelectedModuleId(modId);
    setActiveModule(null);
    setSaveStatus('idle');
    setSaveError(null);
    setSaveToast(null);
    setBlocksBuffer([]);
  };

  const handleSaveBlocks = async () => {
    if (!activeModule) return;
    setSaveStatus('saving');
    setSaveError(null);
    setSaveToast(null);

    const updatedModuleData: ModuleData = {
      ...activeModule,
      title: titleBuffer,
      description: descBuffer,
      difficulty: difficultyBuffer,
      estimatedMinutes: estMinutesBuffer,
      isPublished: publishedBuffer,
      published: publishedBuffer,
      blocks: blocksBuffer.map((b, idx) => ({ ...b, order: idx + 1 })),
    };

    try {
      // 1. Keep editor's current unsaved content in memory (titleBuffer & blocksBuffer remain unchanged)
      // 2. Attempt Firestore save and await confirmation
      await updateModuleMeta(activeModule.id, updatedModuleData);

      // 3. Only after Firestore confirms success:
      setActiveModule(updatedModuleData);
      setSaveStatus('success');
      setSaveToast(`✓ Successfully saved changes to module "${titleBuffer}"!`);
      setTimeout(() => {
        setSaveStatus((curr) => (curr === 'success' ? 'idle' : curr));
        setSaveToast(null);
      }, 4000);
    } catch (err: any) {
      // If Firestore fails:
      // - do not display success
      // - do not pretend the module was saved
      // - preserve the editor content so the admin can retry
      // - display a clear "Save failed. Please try again." state
      // - log the technical error appropriately
      console.error(`[Admin CMS] Failed to save module ${activeModule.id}:`, err);
      setSaveStatus('error');
      setSaveError(err?.message || 'Save failed. Please try again.');
    }
  };

  const handleTogglePublish = async () => {
    if (!activeModule) return;
    const newStatus = !publishedBuffer;
    setSaveStatus('saving');
    setSaveError(null);
    setSaveToast(null);

    try {
      await updateModuleMeta(activeModule.id, {
        isPublished: newStatus,
        published: newStatus,
      });
      setActiveModule((current) =>
        current
          ? { ...current, isPublished: newStatus, published: newStatus }
          : current
      );
      setPublishedBuffer(newStatus);
      setSaveStatus('success');
      setSaveToast(`✓ Module "${titleBuffer}" is now ${newStatus ? 'Published' : 'Draft'}!`);
      setTimeout(() => {
        setSaveStatus((curr) => (curr === 'success' ? 'idle' : curr));
        setSaveToast(null);
      }, 4000);
    } catch (err: any) {
      console.error(`[Admin CMS] Failed to toggle publish status for ${activeModule.id}:`, err);
      setSaveStatus('error');
      setSaveError(err?.message || 'Failed to update publish status on server. Please try again.');
    }
  };

  const handleMoveBlock = (index: number, direction: 'up' | 'down') => {
    const newBlocks = [...blocksBuffer];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newBlocks.length) return;

    const temp = newBlocks[index];
    newBlocks[index] = newBlocks[targetIndex];
    newBlocks[targetIndex] = temp;
    setBlocksBuffer(newBlocks);
  };

  const handleDeleteBlock = (index: number) => {
    const newBlocks = blocksBuffer.filter((_, i) => i !== index);
    setBlocksBuffer(newBlocks);
  };

  const handleAddBlock = (type: BlockType) => {
    const id = `block-${Date.now()}`;
    const order = blocksBuffer.length + 1;

    let newBlock: ContentBlock;

    switch (type) {
      case 'text':
        newBlock = {
          id,
          type: 'text',
          order,
          content: 'Add detailed strategic explanation here. Supports **bold**, *italics*, and bullet lists.',
        };
        break;
      case 'heading':
        newBlock = {
          id,
          type: 'heading',
          order,
          level: 2,
          title: 'New Section Title',
          subtitle: 'Section description or strategic focus',
        };
        break;
      case 'poker-tip':
        newBlock = {
          id,
          type: 'poker-tip',
          order,
          tip: 'Always evaluate your opponent’s perceived range before calling down multi-street bets.',
          authorNote: 'Curriculum Director Note',
        };
        break;
      case 'warning':
        newBlock = {
          id,
          type: 'warning',
          order,
          title: 'Common Blunder',
          message: 'Avoid open-limping from early position. Either raise to take initiative or fold.',
        };
        break;
      case 'key-concept':
        newBlock = {
          id,
          type: 'key-concept',
          order,
          concept: 'Pot Equity & Realization',
          takeaway: 'Your equity only generates profit if you are able to realize it without getting bluffed off your share.',
        };
        break;
      case 'interactive-example':
        newBlock = {
          id,
          type: 'interactive-example',
          order,
          exampleId: `sim-${Date.now()}`,
          htmlPath: '/interactive/beginner/module-03/position-decision/index.html',
          title: 'Custom Poker Simulator',
          height: 520,
          description: 'Test decisions in this interactive hand scenario.',
        };
        break;
      case 'infographic':
        newBlock = {
          id,
          type: 'infographic',
          order,
          infographicType: 'positions_table',
          title: 'Table Position Strategy Matrix',
        };
        break;
      case 'summary':
        newBlock = {
          id,
          type: 'summary',
          order,
          title: 'Key Lesson Takeaways',
          bullets: ['Understand hand strength hierarchies', 'Maintain position advantage on future streets'],
        };
        break;
      case 'image':
        newBlock = {
          id,
          type: 'image',
          order,
          src: 'https://images.unsplash.com/photo-1511193311914-0346f16efe90?w=1200&auto=format&fit=crop&q=80',
          alt: 'Poker Table Strategy',
          caption: 'High-stakes strategy breakdown',
        };
        break;
      case 'divider':
      default:
        newBlock = { id, type: 'divider', order, style: 'cards' };
        break;
    }

    setBlocksBuffer([...blocksBuffer, newBlock]);
  };

  const handleResetCatalog = () => {
    if (confirm('Reset all 51 modules and content blocks to initial seed curriculum?')) {
      resetModulesToDefault();
      refreshData();
      alert('Modules successfully reset to default catalog.');
    }
  };

  const handleSyncToFirestore = async () => {
    try {
      setSyncingFirestore(true);
      setSyncMsg('Syncing all 51 curriculum seed modules to Firestore...');
      const count = await courseRepository.seedCurriculumToFirestore();
      setSyncMsg(`✓ Successfully synced ${count} modules to Firestore!`);
      setTimeout(() => setSyncMsg(null), 4000);
      refreshData();
    } catch (err: any) {
      setSyncMsg(`Sync failed: ${err?.message || 'Database unavailable'}`);
      setTimeout(() => setSyncMsg(null), 5000);
    } finally {
      setSyncingFirestore(false);
    }
  };

  const handleCreateNewModule = async () => {
    const title = prompt('Enter new module title:');
    if (!title) return;
    const courseIdInput = prompt('Enter course (beginner / advanced):')?.toLowerCase();
    const courseId: CourseId = courseIdInput === 'advanced' ? 'advanced' : 'beginner';
    const num = modules.filter((m) => m.courseId === courseId).length + 1;
    const newId = `${courseId}-${String(num).padStart(2, '0')}`;

    const newMod: ModuleData = {
      id: newId,
      courseId,
      moduleNumber: num,
      title,
      description: 'Newly added curriculum module.',
      estimatedMinutes: 15,
      difficulty: courseId === 'advanced' ? 'advanced' : 'beginner',
      isPublished: true,
      published: true,
      order: num,
      blocks: [
        {
          id: `b-init-1`,
          type: 'heading',
          order: 1,
          level: 1,
          title,
          subtitle: 'Comprehensive Strategy Guide',
        },
        {
          id: `b-init-2`,
          type: 'text',
          order: 2,
          content: 'Add your strategic analysis, equations, and rules here.',
        },
      ],
    };

    setSaveStatus('saving');
    setSaveError(null);
    setSaveToast(null);

    try {
      await addNewModule(newMod);
      setSelectedModuleId(newMod.id);
      setActiveModule(newMod);
      setTitleBuffer(newMod.title);
      setDescBuffer(newMod.description || '');
      setDifficultyBuffer(newMod.difficulty || 'beginner');
      setEstMinutesBuffer(newMod.estimatedMinutes || 15);
      setPublishedBuffer(true);
      setBlocksBuffer(newMod.blocks);
      setSaveStatus('success');
      setSaveToast(`✓ Successfully created and saved module "${newMod.title}"!`);
      setTimeout(() => {
        setSaveStatus((curr) => (curr === 'success' ? 'idle' : curr));
        setSaveToast(null);
      }, 4000);
    } catch (err: any) {
      console.error('[Admin CMS] Failed to create module in database:', err);
      setSaveStatus('error');
      setSaveError(err?.message || 'Failed to create new module on server. Please try again.');
    }
  };

  const handleToggleProgression = async (key: 'beginnerSequential' | 'advancedSequential') => {
    try {
      await updateCourseSettings({
        ...settings,
        [key]: !settings[key],
      });
    } catch (err: any) {
      console.error('Failed to update course settings on server:', err);
      alert(`Progression setting save failed: ${err?.message || 'Please try again.'}`);
    }
  };

  const filteredModules = modules.filter((m) => {
    if (courseFilter === 'all') return true;
    return m.courseId === courseFilter;
  });

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-rose-500/30 bg-slate-900/80 p-8 sm:p-12 shadow-xl backdrop-blur">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-400 mb-6">
            <Shield className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-100">Administrator Access Required</h2>
          <p className="mt-3 text-slate-400 text-sm max-w-md mx-auto">
            This section is restricted to authorized curriculum editors with the Firebase Auth custom claim <code className="text-amber-400 bg-amber-950/40 px-1.5 py-0.5 rounded text-xs">admin: true</code>.
          </p>
          <div className="mt-8 flex justify-center gap-4">
            <button
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition shadow-lg shadow-emerald-950/50"
            >
              <ArrowLeft className="h-4 w-4" />
              Return to Student Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 text-xs font-bold text-amber-400 border border-amber-500/30">
              <Shield className="h-3.5 w-3.5" /> Content Management System
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            Curriculum Administration & Block Editor
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Manage course settings, progression rules, and modify any content blocks across all 51 modules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isLiveFirebase && (
            <button
              onClick={handleSyncToFirestore}
              disabled={syncingFirestore}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/50 disabled:opacity-50"
              title="Push all 51 modules into Firestore database"
            >
              <Save className="h-3.5 w-3.5" />
              {syncingFirestore ? 'Syncing...' : 'Sync 51 Modules to Firestore'}
            </button>
          )}
          <button
            onClick={() => onNavigate('dashboard')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Dashboard
          </button>
          <button
            onClick={handleResetCatalog}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-900/60 bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-900/50"
            title="Reset curriculum to original state"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Default Seed
          </button>
        </div>
      </div>

      {syncMsg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/60 p-3.5 text-xs font-bold text-emerald-300">
          {syncMsg}
        </div>
      )}

      {/* Course Settings & Progression Toggle */}
      <div className="rounded-2xl border border-slate-800 bg-[#161B22] p-6 space-y-4">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Settings className="h-4 w-4 text-emerald-400" />
          Course Progression Settings
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0D1117] p-4">
            <div>
              <div className="text-sm font-bold text-slate-200">Beginner Sequential Unlock</div>
              <div className="text-xs text-slate-400">
                {settings.beginnerSequential
                  ? 'Students must complete Module N to unlock Module N+1'
                  : 'Free navigation: all 18 modules unlocked'}
              </div>
            </div>
            <button
              onClick={() => handleToggleProgression('beginnerSequential')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                settings.beginnerSequential
                  ? 'bg-amber-500/20 border border-amber-500/40 text-amber-300'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
              }`}
            >
              {settings.beginnerSequential ? 'Enabled (Locked)' : 'Disabled (Open)'}
            </button>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0D1117] p-4">
            <div>
              <div className="text-sm font-bold text-slate-200">Advanced Sequential Unlock</div>
              <div className="text-xs text-slate-400">
                {settings.advancedSequential
                  ? 'Students must complete Module N to unlock Module N+1'
                  : 'Free navigation: all 33 modules unlocked'}
              </div>
            </div>
            <button
              onClick={() => handleToggleProgression('advancedSequential')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                settings.advancedSequential
                  ? 'bg-amber-500/20 border border-amber-500/40 text-amber-300'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
              }`}
            >
              {settings.advancedSequential ? 'Enabled (Locked)' : 'Disabled (Open)'}
            </button>
          </div>
        </div>
      </div>

      {/* Main CMS Split: Left Modules List, Right Content Block Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left: Module Navigator (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Curriculum Modules ({modules.length})</h3>
            <button
              onClick={handleCreateNewModule}
              disabled={saveStatus === 'saving'}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-bold text-slate-900 hover:bg-emerald-400 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" /> Add Module
            </button>
          </div>

          {/* Filter */}
          <div className="flex gap-1 rounded-lg border border-slate-800 bg-[#161B22] p-1 text-xs">
            <button
              onClick={() => setCourseFilter('all')}
              className={`flex-1 py-1 rounded font-semibold transition-colors ${
                courseFilter === 'all' ? 'bg-[#0D1117] text-white border border-slate-700' : 'text-slate-400 hover:text-white'
              }`}
            >
              All (51)
            </button>
            <button
              onClick={() => setCourseFilter('beginner')}
              className={`flex-1 py-1 rounded font-semibold transition-colors ${
                courseFilter === 'beginner' ? 'bg-[#0D1117] text-emerald-400 border border-slate-700' : 'text-slate-400 hover:text-white'
              }`}
            >
              Beginner (18)
            </button>
            <button
              onClick={() => setCourseFilter('advanced')}
              className={`flex-1 py-1 rounded font-semibold transition-colors ${
                courseFilter === 'advanced' ? 'bg-[#0D1117] text-indigo-400 border border-slate-700' : 'text-slate-400 hover:text-white'
              }`}
            >
              Advanced (33)
            </button>
          </div>

          {/* Modules selector list */}
          <div className="max-h-[600px] overflow-y-auto space-y-1.5 rounded-xl border border-slate-800 bg-[#161B22] p-2">
            {filteredModules.map((m) => (
              <button
                key={m.id}
                onClick={() => handleSelectModule(m.id)}
                className={`flex w-full items-center justify-between rounded-lg p-2.5 text-left text-xs transition-all ${
                  selectedModuleId === m.id
                    ? 'bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 font-bold'
                    : 'text-slate-300 hover:bg-[#0D1117]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-slate-500 text-[11px]">
                    {String(m.moduleNumber).padStart(2, '0')}
                  </span>
                  <span className="truncate">{m.title}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {m.isPublished === false && (
                    <span className="rounded bg-amber-950/60 text-amber-400 border border-amber-500/30 px-1 py-0.2 text-[9px] font-bold uppercase">
                      Draft
                    </span>
                  )}
                  <span className="text-[10px] uppercase font-bold text-slate-500">
                    {activeModule?.id === m.id ? activeModule.blocks.length : '—'} blocks
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Block Editor for activeModule (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {activeModule && (
            <div className="rounded-2xl border border-slate-800 bg-[#161B22] p-6 space-y-6">
              
              {/* Module Meta Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      Editing Module: {activeModule.id} ({activeModule.courseId})
                    </span>
                    <button
                      onClick={handleTogglePublish}
                      disabled={saveStatus === 'saving'}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold transition-colors border ${
                        publishedBuffer
                          ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/20'
                          : 'bg-amber-500/10 border-amber-500/40 text-amber-400 hover:bg-amber-500/20'
                      }`}
                      title="Toggle module publication status"
                    >
                      {publishedBuffer ? 'Published' : 'Draft'}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={titleBuffer}
                    onChange={(e) => setTitleBuffer(e.target.value)}
                    placeholder="Module Title"
                    className="block w-full rounded-lg border border-slate-700 bg-[#0D1117] px-3 py-1.5 text-base font-bold text-white focus:border-emerald-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={descBuffer}
                    onChange={(e) => setDescBuffer(e.target.value)}
                    placeholder="Short strategic description..."
                    className="block w-full rounded-lg border border-slate-700/60 bg-[#0D1117] px-3 py-1 text-xs text-slate-300 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setPreviewOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1117] px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800"
                  >
                    <Eye className="h-3.5 w-3.5 text-sky-400" /> Preview
                  </button>
                  <button
                    onClick={handleSaveBlocks}
                    disabled={saveStatus === 'saving'}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-900 hover:bg-emerald-400 disabled:opacity-50 shadow-lg shadow-emerald-500/20 transition-all"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saveStatus === 'saving' ? 'Saving to Server...' : 'Save Changes'}
                  </button>
                </div>
              </div>

              {/* Status alerts */}
              {saveToast && (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/60 p-3 text-xs font-bold text-emerald-300 flex items-center justify-between">
                  <span>{saveToast}</span>
                </div>
              )}

              {saveStatus === 'error' && (
                <div className="rounded-lg border border-rose-500/50 bg-rose-950/70 p-3 text-xs font-bold text-rose-300 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-rose-200">
                      <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
                      <span>Save failed. Please try again.</span>
                    </div>
                    {saveError && (
                      <div className="mt-1 text-[11px] font-normal text-rose-300/80 font-mono">
                        {saveError}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={handleSaveBlocks}
                    className="shrink-0 rounded bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500 transition shadow"
                  >
                    Retry Save
                  </button>
                </div>
              )}

              {/* Add New Block Toolbar */}
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Add Content Block
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => handleAddBlock('text')}
                    className="inline-flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
                  >
                    <FileText className="h-3 w-3 text-sky-400" /> Text
                  </button>
                  <button
                    onClick={() => handleAddBlock('heading')}
                    className="inline-flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
                  >
                    <Layers className="h-3 w-3 text-indigo-400" /> Heading
                  </button>
                  <button
                    onClick={() => handleAddBlock('interactive-example')}
                    className="inline-flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
                  >
                    <Play className="h-3 w-3 text-emerald-400" /> Interactive HTML
                  </button>
                  <button
                    onClick={() => handleAddBlock('infographic')}
                    className="inline-flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
                  >
                    <Sparkles className="h-3 w-3 text-amber-400" /> Infographic
                  </button>
                  <button
                    onClick={() => handleAddBlock('poker-tip')}
                    className="inline-flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
                  >
                    <Lightbulb className="h-3 w-3 text-yellow-400" /> Pro Tip
                  </button>
                  <button
                    onClick={() => handleAddBlock('warning')}
                    className="inline-flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
                  >
                    <AlertTriangle className="h-3 w-3 text-rose-400" /> Warning
                  </button>
                  <button
                    onClick={() => handleAddBlock('key-concept')}
                    className="inline-flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
                  >
                    <KeyRound className="h-3 w-3 text-purple-400" /> Key Concept
                  </button>
                  <button
                    onClick={() => handleAddBlock('image')}
                    className="inline-flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
                  >
                    <ImageIcon className="h-3 w-3 text-teal-400" /> Image
                  </button>
                </div>
              </div>

              {/* Blocks Editor List */}
              <div className="space-y-4">
                {blocksBuffer.map((block, idx) => (
                  <div
                    key={block.id}
                    className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-3 relative group"
                  >
                    {/* Header bar of block */}
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-500">
                          #{idx + 1}
                        </span>
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-bold uppercase text-slate-300">
                          {block.type}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleMoveBlock(idx, 'up')}
                          disabled={idx === 0}
                          className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                          title="Move block up"
                        >
                          <ChevronUp className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleMoveBlock(idx, 'down')}
                          disabled={idx === blocksBuffer.length - 1}
                          className="p-1 text-slate-400 hover:text-white disabled:opacity-30"
                          title="Move block down"
                        >
                          <ChevronDown className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteBlock(idx)}
                          className="p-1 text-rose-400 hover:text-rose-300 ml-2"
                          title="Delete block"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Block-Specific Inputs */}
                    {block.type === 'text' && (
                      <div>
                        <label className="block text-[11px] text-slate-400 font-semibold mb-1">
                          Text Content (Markdown supported)
                        </label>
                        <textarea
                          rows={4}
                          value={block.content}
                          onChange={(e) => {
                            const copy = [...blocksBuffer];
                            (copy[idx] as TextBlockData).content = e.target.value;
                            setBlocksBuffer(copy);
                          }}
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                    )}

                    {block.type === 'heading' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-400 font-semibold mb-1">
                            Heading Title
                          </label>
                          <input
                            type="text"
                            value={block.title}
                            onChange={(e) => {
                              const copy = [...blocksBuffer];
                              (copy[idx] as HeadingBlockData).title = e.target.value;
                              setBlocksBuffer(copy);
                            }}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 font-semibold mb-1">
                            Subtitle (optional)
                          </label>
                          <input
                            type="text"
                            value={block.subtitle || ''}
                            onChange={(e) => {
                              const copy = [...blocksBuffer];
                              (copy[idx] as HeadingBlockData).subtitle = e.target.value;
                              setBlocksBuffer(copy);
                            }}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                          />
                        </div>
                      </div>
                    )}

                    {block.type === 'interactive-example' && (
                      <div className="space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] text-slate-400 font-semibold mb-1">
                              Simulation Title
                            </label>
                            <input
                              type="text"
                              value={block.title}
                              onChange={(e) => {
                                const copy = [...blocksBuffer];
                                (copy[idx] as InteractiveExampleBlockData).title = e.target.value;
                                setBlocksBuffer(copy);
                              }}
                              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-400 font-semibold mb-1">
                              HTML Relative Path
                            </label>
                            <input
                              type="text"
                              value={block.htmlPath}
                              onChange={(e) => {
                                const copy = [...blocksBuffer];
                                (copy[idx] as InteractiveExampleBlockData).htmlPath = e.target.value;
                                setBlocksBuffer(copy);
                              }}
                              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white font-mono"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 font-semibold mb-1">
                            Simulation Prompt / Description
                          </label>
                          <input
                            type="text"
                            value={block.description || ''}
                            onChange={(e) => {
                              const copy = [...blocksBuffer];
                              (copy[idx] as InteractiveExampleBlockData).description = e.target.value;
                              setBlocksBuffer(copy);
                            }}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                          />
                        </div>
                      </div>
                    )}

                    {block.type === 'infographic' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-400 font-semibold mb-1">
                            Infographic Type
                          </label>
                          <select
                            value={block.infographicType}
                            onChange={(e) => {
                              const copy = [...blocksBuffer];
                              (copy[idx] as InfographicBlockData).infographicType = e.target.value as any;
                              setBlocksBuffer(copy);
                            }}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                          >
                            <option value="hand_ranks">10 Hand Rankings Table</option>
                            <option value="positions_table">Table Positions Diagram</option>
                            <option value="range_chart">3-Bet Range Grid</option>
                            <option value="pot_odds_matrix">Pot Odds & Equity Matrix</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 font-semibold mb-1">
                            Infographic Title
                          </label>
                          <input
                            type="text"
                            value={block.title}
                            onChange={(e) => {
                              const copy = [...blocksBuffer];
                              (copy[idx] as InfographicBlockData).title = e.target.value;
                              setBlocksBuffer(copy);
                            }}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                          />
                        </div>
                      </div>
                    )}

                    {block.type === 'poker-tip' && (
                      <div>
                        <label className="block text-[11px] text-slate-400 font-semibold mb-1">
                          Strategy Tip
                        </label>
                        <textarea
                          rows={2}
                          value={block.tip}
                          onChange={(e) => {
                            const copy = [...blocksBuffer];
                            (copy[idx] as PokerTipBlockData).tip = e.target.value;
                            setBlocksBuffer(copy);
                          }}
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2 text-xs text-white"
                        />
                      </div>
                    )}

                    {block.type === 'warning' && (
                      <div>
                        <label className="block text-[11px] text-slate-400 font-semibold mb-1">
                          Warning Message
                        </label>
                        <input
                          type="text"
                          value={block.message}
                          onChange={(e) => {
                            const copy = [...blocksBuffer];
                            (copy[idx] as WarningBlockData).message = e.target.value;
                            setBlocksBuffer(copy);
                          }}
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                        />
                      </div>
                    )}

                    {block.type === 'key-concept' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-400 font-semibold mb-1">
                            Concept Name
                          </label>
                          <input
                            type="text"
                            value={block.concept}
                            onChange={(e) => {
                              const copy = [...blocksBuffer];
                              (copy[idx] as KeyConceptBlockData).concept = e.target.value;
                              setBlocksBuffer(copy);
                            }}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 font-semibold mb-1">
                            Core Takeaway
                          </label>
                          <input
                            type="text"
                            value={block.takeaway}
                            onChange={(e) => {
                              const copy = [...blocksBuffer];
                              (copy[idx] as KeyConceptBlockData).takeaway = e.target.value;
                              setBlocksBuffer(copy);
                            }}
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Preview Modal */}
      {previewOpen && activeModule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
              <h3 className="text-lg font-bold text-white">
                Live Module Preview: {activeModule.title}
              </h3>
              <button
                onClick={() => setPreviewOpen(false)}
                className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                Close Preview
              </button>
            </div>

            <ModuleRenderer
              module={{
                ...activeModule,
                blocks: blocksBuffer,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
