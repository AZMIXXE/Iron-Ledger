import { Pause, Play, RotateCcw, Timer, Volume2, VolumeX, X } from 'lucide-react';
import type { RestTimerState } from '../types/workout';
import { formatCountdown } from '../utils/strength';

interface RestTimerBarProps {
  timer: RestTimerState;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onTogglePause: () => void;
  onAdjust: (deltaSec: number) => void;
  onStartPreset: (sec: number) => void;
  onDismiss: () => void;
  compact?: boolean;
}

export function RestTimerBar({
  timer,
  soundEnabled,
  onToggleSound,
  onTogglePause,
  onAdjust,
  onStartPreset,
  onDismiss,
  compact = false,
}: RestTimerBarProps) {
  const progress =
    timer.totalSec > 0
      ? Math.min(100, Math.max(0, ((timer.totalSec - timer.remainingSec) / timer.totalSec) * 100))
      : 0;

  return (
    <div
      className={`rounded-xl border transition-colors overflow-hidden ${
        timer.isFinished
          ? 'bg-[#F0FDFA] border-[#99F6E4]'
          : 'bg-[#111827] border-[#1F2937] text-white'
      } ${compact ? 'shadow-lg' : ''}`}
      role="region"
      aria-label="Rest countdown timer"
    >
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              timer.isFinished
                ? 'bg-[#0F766E] text-white'
                : 'bg-[#1F2937] text-[#93C5FD]'
            }`}
          >
            <Timer className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div
              className={`font-mono text-xl font-semibold leading-none tabular-nums ${
                timer.isFinished ? 'text-[#0F766E]' : 'text-white'
              }`}
              data-testid="rest-timer-readout"
            >
              {timer.isFinished ? 'Rest complete' : formatCountdown(timer.remainingSec)}
            </div>
            <div
              className={`mt-1 text-xs truncate ${
                timer.isFinished ? 'text-[#115E59]' : 'text-[#9CA3AF]'
              }`}
            >
              {timer.exerciseName || 'Rest timer'}
              {!timer.isFinished && ` · ${timer.isRunning ? 'Counting down' : 'Paused'}`}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!compact && (
            <div className="hidden sm:flex items-center gap-1 mr-1">
              {[60, 90, 120, 180].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onStartPreset(sec)}
                  className={`px-2 py-1 text-xs font-mono tabular-nums rounded-md transition-colors ${
                    timer.isFinished
                      ? 'text-[#115E59] hover:bg-[#CCFBF1]'
                      : 'text-[#D1D5DB] hover:bg-[#1F2937] hover:text-white'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => onAdjust(-15)}
            className={`px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg transition-colors whitespace-nowrap ${
              timer.isFinished
                ? 'bg-white border border-[#99F6E4] text-[#0F766E] hover:bg-[#CCFBF1]'
                : 'bg-[#1F2937] text-white hover:bg-[#374151]'
            }`}
            aria-label="Subtract 15 seconds"
          >
            -15s
          </button>

          <button
            type="button"
            onClick={() => onAdjust(15)}
            className={`px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg transition-colors whitespace-nowrap ${
              timer.isFinished
                ? 'bg-white border border-[#99F6E4] text-[#0F766E] hover:bg-[#CCFBF1]'
                : 'bg-[#1F2937] text-white hover:bg-[#374151]'
            }`}
            aria-label="Add 15 seconds"
          >
            +15s
          </button>

          {timer.isFinished ? (
            <button
              type="button"
              onClick={() => onStartPreset(timer.totalSec)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restart
            </button>
          ) : (
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={timer.isRunning ? 'Pause rest timer' : 'Resume rest timer'}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#111827] bg-white rounded-lg hover:bg-[#E5E7EB] transition-colors whitespace-nowrap"
            >
              {timer.isRunning ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  Resume
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute timer chime' : 'Enable timer chime'}
            className={`p-1.5 rounded-lg transition-colors ${
              timer.isFinished
                ? 'text-[#0F766E] hover:bg-[#CCFBF1]'
                : 'text-[#9CA3AF] hover:text-white hover:bg-[#1F2937]'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss rest timer"
            className={`p-1.5 rounded-lg transition-colors ${
              timer.isFinished
                ? 'text-[#0F766E] hover:bg-[#CCFBF1]'
                : 'text-[#9CA3AF] hover:text-white hover:bg-[#1F2937]'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className={`h-1 w-full ${timer.isFinished ? 'bg-[#CCFBF1]' : 'bg-[#1F2937]'}`}>
        <div
          className={`h-full transition-all duration-300 ease-linear ${
            timer.isFinished ? 'bg-[#0F766E]' : 'bg-[#60A5FA]'
          }`}
          style={{ width: `${timer.isFinished ? 100 : progress}%` }}
        />
      </div>
    </div>
  );
}
