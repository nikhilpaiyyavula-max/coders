import React, { useRef, useState } from 'react';
import { Film, Play, Sparkles, Trash2, Upload, X } from 'lucide-react';
import type { IntroVideoMode, IntroVideoPreferences } from '../utils/introPreferences';
import { validateVideoFile } from '../utils/introPreferences';

interface IntroVideoOptionsModalProps {
  open: boolean;
  prefs: IntroVideoPreferences;
  customVideoUrl: string | null;
  onClose: () => void;
  onChangeMode: (mode: IntroVideoMode) => void;
  onToggleAutoPlay: (value: boolean) => void;
  onUploadVideo: (file: File) => Promise<void>;
  onRemoveVideo: () => Promise<void>;
  onPlayNow: () => void;
}

export function IntroVideoOptionsModal({
  open,
  prefs,
  customVideoUrl,
  onClose,
  onChangeMode,
  onToggleAutoPlay,
  onUploadVideo,
  onRemoveVideo,
  onPlayNow,
}: IntroVideoOptionsModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  if (!open) return null;

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const validation = validateVideoFile(file);
    if (!validation.ok) {
      setError(validation.error ?? 'Invalid video file.');
      return;
    }

    setError('');
    setUploading(true);
    try {
      await onUploadVideo(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save video locally.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    setError('');
    await onRemoveVideo();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="intro-video-options-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1224] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Film className="w-5 h-5 text-violet-600 dark:text-cyan-400" aria-hidden="true" />
            <h2
              id="intro-video-options-title"
              className="font-[family-name:var(--font-display)] text-lg font-semibold"
            >
              Intro Video Options
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close video options"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-5 max-h-[75vh] overflow-y-auto">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Choose whether StudyAI plays the built-in cinematic animation or your own local video file when opening or replaying the intro.
          </p>

          {/* Source Selection Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onChangeMode('animated')}
              aria-pressed={prefs.mode === 'animated'}
              className={`text-left rounded-xl p-4 border transition-all cursor-pointer ${
                prefs.mode === 'animated'
                  ? 'border-violet-500 dark:border-cyan-400 bg-violet-50/70 dark:bg-cyan-500/10'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <Sparkles
                className={`w-5 h-5 mb-2 ${
                  prefs.mode === 'animated'
                    ? 'text-violet-600 dark:text-cyan-400'
                    : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <p className="text-sm font-semibold">Cinematic Animation</p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Built-in 4-scene neural sphere & logo sequence
              </p>
            </button>

            <button
              type="button"
              onClick={() => onChangeMode('video')}
              aria-pressed={prefs.mode === 'video'}
              className={`text-left rounded-xl p-4 border transition-all cursor-pointer ${
                prefs.mode === 'video'
                  ? 'border-violet-500 dark:border-cyan-400 bg-violet-50/70 dark:bg-cyan-500/10'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <Film
                className={`w-5 h-5 mb-2 ${
                  prefs.mode === 'video'
                    ? 'text-violet-600 dark:text-cyan-400'
                    : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <p className="text-sm font-semibold">Custom Video</p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Upload MP4, WebM, MOV, or OGG (up to 60 MB)
              </p>
            </button>
          </div>

          {/* Custom Video Upload / Preview */}
          {prefs.mode === 'video' && (
            <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#070D1C] p-4">
              <input
                ref={inputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,video/ogg,.mp4,.webm,.mov,.ogv,.m4v"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Upload custom intro video"
              />

              {customVideoUrl ? (
                <>
                  <video
                    src={customVideoUrl}
                    controls
                    playsInline
                    className="w-full rounded-lg bg-black max-h-48 object-contain"
                  />
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate max-w-[260px]">
                      {prefs.customVideoName ?? 'Custom intro video'}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        disabled={uploading}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={handleRemove}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  disabled={uploading}
                  className="w-full flex flex-col items-center justify-center gap-2 py-6 px-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-violet-500 dark:hover:border-cyan-400 transition-colors cursor-pointer"
                >
                  <Upload className="w-6 h-6 text-violet-600 dark:text-cyan-400" aria-hidden="true" />
                  <span className="text-sm font-medium">
                    {uploading ? 'Saving video...' : 'Choose a video file'}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Stored locally in this browser for instant playback
                  </span>
                </button>
              )}

              {error && (
                <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}
            </div>
          )}

          {/* Auto-play toggle */}
          <label className="flex items-center justify-between gap-4 pt-1 cursor-pointer">
            <div>
              <p className="text-sm font-medium">Auto-play every time app opens</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Play the dynamic feature intro automatically whenever StudyAI loads
              </p>
            </div>
            <input
              type="checkbox"
              checked={prefs.autoPlayOnLaunch}
              onChange={(e) => onToggleAutoPlay(e.target.checked)}
              className="w-4 h-4 accent-violet-600 dark:accent-cyan-400 shrink-0 cursor-pointer"
            />
          </label>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 bg-slate-50/70 dark:bg-[#080E1E]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer min-h-[40px]"
          >
            Done
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onPlayNow();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-violet-600 text-white hover:bg-violet-500 dark:bg-violet-500 dark:hover:bg-violet-400 dark:text-slate-950 transition-colors cursor-pointer min-h-[40px]"
          >
            <Play className="w-4 h-4 fill-current" aria-hidden="true" />
            Play Video Now
          </button>
        </div>
      </div>
    </div>
  );
}
