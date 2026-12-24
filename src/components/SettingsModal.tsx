import { Download, LogIn, LogOut, RotateCcw, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { OneRmFormula, UserSettings, WeightUnit } from '../types/workout';

interface SettingsModalProps {
  settings: UserSettings;
  user: User | null;
  cloudBusy: boolean;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onLoadSampleData: () => void;
  onExportJson: () => void;
  onResetLocalDemo: () => void;
  onClose: () => void;
}

const FORMULA_OPTIONS: { id: OneRmFormula; label: string; desc: string }[] = [
  { id: 'epley', label: 'Epley', desc: 'weight × (1 + reps / 30)' },
  { id: 'brzycki', label: 'Brzycki', desc: 'weight × 36 / (37 - reps)' },
  { id: 'lombardi', label: 'Lombardi', desc: 'weight × reps^0.10' },
];

export function SettingsModal({
  settings,
  user,
  cloudBusy,
  onUpdateSettings,
  onSignIn,
  onSignOut,
  onLoadSampleData,
  onExportJson,
  onResetLocalDemo,
  onClose,
}: SettingsModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-xl bg-white border border-[#E4E7EC] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#EAECF0]">
          <h2 className="text-lg font-semibold text-[#111827]">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-lg text-[#667085] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Weight Unit */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-[#111827]">Weight unit</div>
              <p className="text-xs text-[#667085] mt-0.5">
                Converts all logged weights, volumes, and charts automatically.
              </p>
            </div>
            <div className="flex items-center p-1 bg-[#F2F4F7] rounded-lg shrink-0">
              {(['lb', 'kg'] as WeightUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => onUpdateSettings({ unit: u })}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    settings.unit === u
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#667085] hover:text-[#111827]'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {/* Default Rest Timer */}
          <div className="flex items-center justify-between gap-4 pt-5 border-t border-[#F2F4F7]">
            <div>
              <label htmlFor="default-rest-select" className="text-sm font-medium text-[#111827]">
                Default rest timer
              </label>
              <p className="text-xs text-[#667085] mt-0.5">
                Starting duration when adding new exercises.
              </p>
            </div>
            <select
              id="default-rest-select"
              value={settings.defaultRestSec}
              onChange={(e) => onUpdateSettings({ defaultRestSec: Number(e.target.value) })}
              className="px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-[#D0D5DD] rounded-lg"
            >
              {[30, 45, 60, 75, 90, 120, 150, 180, 240, 300].map((sec) => (
                <option key={sec} value={sec}>
                  {sec}s
                </option>
              ))}
            </select>
          </div>

          {/* Timer Chime */}
          <div className="flex items-center justify-between gap-4 pt-5 border-t border-[#F2F4F7]">
            <div>
              <div className="text-sm font-medium text-[#111827]">Rest timer chime</div>
              <p className="text-xs text-[#667085] mt-0.5">
                Play a gentle audio alert when rest hits 00:00.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.soundEnabled}
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                settings.soundEnabled ? 'bg-[#1D4ED8]' : 'bg-[#D0D5DD]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                  settings.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* 1RM Formula */}
          <div className="pt-5 border-t border-[#F2F4F7]">
            <div className="text-sm font-medium text-[#111827] mb-2">Estimated 1RM formula</div>
            <div className="space-y-2">
              {FORMULA_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ formula: opt.id })}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-left transition-colors ${
                    settings.formula === opt.id
                      ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                      : 'border-[#E4E7EC] hover:bg-[#F9FAFB]'
                  }`}
                >
                  <div>
                    <div className="text-sm font-medium text-[#111827]">{opt.label}</div>
                    <div className="text-xs font-mono text-[#667085]">{opt.desc}</div>
                  </div>
                  <span className="text-xs font-medium text-[#1D4ED8]">
                    {settings.formula === opt.id ? 'Active' : ''}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Account & Data */}
          <div className="pt-5 border-t border-[#F2F4F7] space-y-3">
            <div className="text-sm font-medium text-[#111827]">Account &amp; backup</div>
            {user ? (
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#F9FAFB] border border-[#E4E7EC]">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#111827] truncate">
                    {user.displayName || 'Signed in'}
                  </div>
                  <div className="text-xs text-[#667085] truncate">
                    {user.email} · Synced to cloud
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#374151] bg-white border border-[#D0D5DD] rounded-lg hover:bg-[#F3F4F6] whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#F9FAFB] border border-[#E4E7EC]">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#111827]">Local preview mode</div>
                  <div className="text-xs text-[#667085]">
                    Sign in with Google to save logs across devices.
                  </div>
                </div>
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={onSignIn}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#111827] rounded-lg hover:bg-[#1F2937] disabled:opacity-50 whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign in
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#374151] bg-white border border-[#D0D5DD] rounded-lg hover:bg-[#F9FAFB]"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON backup
              </button>

              {user ? (
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={onLoadSampleData}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#374151] bg-white border border-[#D0D5DD] rounded-lg hover:bg-[#F9FAFB] disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Load sample routines &amp; logs
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onResetLocalDemo}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#374151] bg-white border border-[#D0D5DD] rounded-lg hover:bg-[#F9FAFB]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restore sample data
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end px-6 py-3.5 border-t border-[#EAECF0] bg-[#F9FAFB]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-white bg-[#111827] rounded-lg hover:bg-[#1F2937] transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
