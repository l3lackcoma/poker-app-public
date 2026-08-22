import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Play, RotateCw, CheckCircle2, AlertCircle, Maximize2, Minimize2, Sparkles, HelpCircle } from 'lucide-react';
import { InteractiveExampleBlockData } from '../../types';
import {
  parseTrustedInteractiveEvent,
  validateInteractivePath,
} from '../../security/contentSecurity';
import { pokerTextToPlainText, renderPokerText } from '../module/PokerText';
import {
  loadTrainingAppearance,
  parseTrustedTrainingAppearanceEvent,
  saveTrainingAppearance,
  type TrainingAppearancePreferences,
} from './trainingAppearance';

interface InteractiveExampleProps {
  block: InteractiveExampleBlockData;
  onExampleCompleted?: (score?: number) => void;
}

export const InteractiveExample: React.FC<InteractiveExampleProps> = ({
  block,
  onExampleCompleted,
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [score, setScore] = useState<number | null>(null);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [trainingAppearance, setTrainingAppearance] = useState<TrainingAppearancePreferences>(
    loadTrainingAppearance
  );
  const scoreRef = useRef<number | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const safeInteractivePath = useMemo(
    () => validateInteractivePath(block.htmlPath),
    [block.htmlPath]
  );
  const iframeSource = useMemo(() => {
    if (!safeInteractivePath) return null;
    if (reloadVersion === 0) return safeInteractivePath;

    const url = new URL(safeInteractivePath, 'https://poker-academy.invalid');
    url.searchParams.set('_reload', String(reloadVersion));
    return `${url.pathname}${url.search}${url.hash}`;
  }, [reloadVersion, safeInteractivePath]);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  useEffect(() => {
    setLoading(Boolean(safeInteractivePath));
    setError(!safeInteractivePath);
    setScore(null);
    setIsCompleted(false);
    setReloadVersion(0);
  }, [block.htmlPath, safeInteractivePath]);

  // Secure PostMessage Event Listener
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const expectedSource = iframeRef.current?.contentWindow ?? null;
      const appearance = parseTrustedTrainingAppearanceEvent(event, expectedSource);
      if (appearance) {
        setTrainingAppearance(appearance);
        saveTrainingAppearance(appearance);
        return;
      }

      const message = parseTrustedInteractiveEvent(event, expectedSource);
      if (!message) return;

      if (message.type === 'SCORE_UPDATED' && message.score !== undefined) {
        setScore(message.score);
      }

      if (message.type === 'EXAMPLE_COMPLETED') {
        setIsCompleted(true);
        // The parent callback remains bound to the currently rendered block.
        // Message-supplied module/example identifiers never choose what completes.
        const finalScore = message.score ?? scoreRef.current ?? 100;
        if (onExampleCompleted) {
          onExampleCompleted(finalScore);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onExampleCompleted]);

  const handleReload = () => {
    if (!safeInteractivePath) {
      setError(true);
      return;
    }
    setLoading(true);
    setError(false);
    setReloadVersion((current) => current + 1);
  };

  const sendTrainingAppearance = () => {
    iframeRef.current?.contentWindow?.postMessage(
      {
        source: 'poker-academy-host',
        type: 'APPEARANCE_UPDATED',
        preferences: trainingAppearance,
      },
      '*'
    );
  };

  const handleIframeLoad = () => {
    setLoading(false);
    sendTrainingAppearance();
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch((err) => {
        console.warn('Fullscreen error:', err);
      });
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const heightStyle = isFullscreen ? '100vh' : `${block.height || 520}px`;

  return (
    <div
      ref={containerRef}
      id={`interactive-${block.id}`}
      className={`my-8 rounded-2xl border border-slate-700/80 bg-[#1C2128] shadow-2xl overflow-hidden transition-all ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none bg-[#0B0E14] p-4' : ''
      }`}
    >
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/80 bg-[#161B22] px-6 py-3.5">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">Interactive Simulation</span>
              {isCompleted && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/30">
                  <CheckCircle2 className="h-3 w-3" /> Completed
                </span>
              )}
            </div>
            <h4 className="text-sm font-bold text-white">{renderPokerText(block.title, `${block.id}-title`)}</h4>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {score !== null && (
            <div className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-mono font-bold text-emerald-400">
              Score: {score}%
            </div>
          )}
          <button
            onClick={handleReload}
            title="Reload interactive simulation"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-[#0D1117] text-slate-300 hover:border-slate-600 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-[#0D1117] text-slate-300 hover:border-slate-600 hover:bg-slate-800 hover:text-white transition-colors"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Description & Scenario Card */}
      {block.description && (
        <div className="border-b border-slate-800 bg-[#161B22]/50 px-6 py-2.5 text-xs text-slate-300 leading-relaxed flex items-start gap-2">
          <Sparkles className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <div>{renderPokerText(block.description, `${block.id}-description`)}</div>
        </div>
      )}

      {/* Iframe stage container */}
      <div dir="ltr" data-poker-spatial-boundary="interactive-table" className="relative w-full bg-[#0B0E14]" style={{ height: heightStyle, minHeight: '380px' }}>
        {loading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0B0E14] text-slate-400 gap-3">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-700 border-t-emerald-400" />
            <span className="text-xs font-medium tracking-wide text-slate-400">Loading interactive poker simulator...</span>
          </div>
        )}

        {error || !iframeSource ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0E14] p-6 text-center text-slate-400">
            <AlertCircle className="h-8 w-8 text-rose-400 mb-2" />
            <p className="text-sm font-semibold text-slate-200">
              {safeInteractivePath ? 'Unable to load interactive file' : 'Unsafe interactive path rejected'}
            </p>
            <p className="mt-1 text-xs text-slate-400">Path: {block.htmlPath}</p>
            {safeInteractivePath && (
              <button
                onClick={handleReload}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <RotateCw className="h-3 w-3" /> Retry Loading
              </button>
            )}
          </div>
        ) : (
          <iframe
            key={`${safeInteractivePath}-${reloadVersion}`}
            ref={iframeRef}
            src={iframeSource}
            title={pokerTextToPlainText(block.title)}
            className="w-full h-full border-0"
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
            onLoad={handleIframeLoad}
            onError={() => {
              setLoading(false);
              setError(true);
            }}
          />
        )}
      </div>

      {/* Optional explanation / post-exercise takeaway */}
      {block.explanation && (
        <div className="border-t border-slate-800 bg-[#161B22] px-6 py-3.5 text-xs text-slate-300 leading-relaxed flex items-start gap-2">
          <HelpCircle className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-sky-300 font-semibold">Strategic Rationale: </strong>
            {renderPokerText(block.explanation, `${block.id}-explanation`)}
          </div>
        </div>
      )}
    </div>
  );
};
