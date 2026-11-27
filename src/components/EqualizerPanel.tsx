import { EQ_BAND_FREQUENCIES, EQ_PRESETS, useAudioEngine } from '../audio/AudioEngineContext';
import { useAuth } from '../context/AuthContext';

const BAND_LABELS = ['60 Hz', '230 Hz', '910 Hz', '3.6 kHz', '14 kHz'];

export function EqualizerPanel() {
  const { settings, updateSettings } = useAuth();
  const { webAudioSupported } = useAudioEngine();
  const eq = settings.equalizer;

  if (!webAudioSupported) {
    return (
      <div className="p-4 rounded-xl border border-zinc-200 dark:border-[#292929] bg-zinc-50 dark:bg-[#191919] text-sm text-zinc-600 dark:text-[#A1A1AA]">
        Web Audio API equalizer processing is unavailable in this browser environment.
      </div>
    );
  }

  const applyPreset = (name: string) => {
    const preset = EQ_PRESETS[name];
    if (!preset) return;
    updateSettings({
      equalizer: {
        ...eq,
        preset: name,
        bass: preset.bass,
        treble: preset.treble,
        bands: [...preset.bands],
      },
    });
  };

  const updateBand = (index: number, value: number) => {
    const nextBands = [...eq.bands];
    nextBands[index] = value;
    updateSettings({
      equalizer: {
        ...eq,
        preset: 'Custom',
        bands: nextBands,
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-zinc-900 dark:text-white">5-Band Studio Equalizer</h3>
          <p className="text-xs text-zinc-500 dark:text-[#A1A1AA]">
            Live Web Audio API BiquadFilter DSP shaping applied in real time.
          </p>
        </div>
        <button
          type="button"
          onClick={() => updateSettings({ equalizer: { ...eq, enabled: !eq.enabled } })}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            eq.enabled
              ? 'bg-[var(--musiq-accent)] text-[#090909]'
              : 'bg-zinc-200 dark:bg-[#292929] text-zinc-700 dark:text-[#A1A1AA]'
          }`}
        >
          {eq.enabled ? 'Equalizer Active' : 'Equalizer Bypassed'}
        </button>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-2">
        {[...Object.keys(EQ_PRESETS), 'Custom'].map((name) => {
          const active = eq.preset === name;
          return (
            <button
              key={name}
              type="button"
              disabled={!eq.enabled && name !== 'Custom'}
              onClick={() => (name === 'Custom' ? null : applyPreset(name))}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                active
                  ? 'border-[var(--musiq-accent)] bg-[var(--musiq-accent)]/15 text-zinc-900 dark:text-[var(--musiq-accent)]'
                  : 'border-zinc-200 dark:border-[#292929] bg-white dark:bg-[#191919] text-zinc-600 dark:text-[#A1A1AA] hover:border-zinc-400 dark:hover:border-zinc-600'
              }`}
            >
              {name}
            </button>
          );
        })}
      </div>

      {/* Bass & Treble Shelves */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 transition-opacity ${eq.enabled ? 'opacity-100' : 'opacity-45 pointer-events-none'}`}>
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-[#292929] bg-zinc-50 dark:bg-[#121212]">
          <div className="flex items-center justify-between mb-2 text-xs">
            <span className="font-medium text-zinc-700 dark:text-zinc-200">Bass (100 Hz Low Shelf)</span>
            <span className="font-mono-nums text-zinc-900 dark:text-[var(--musiq-accent)]">
              {eq.bass > 0 ? `+${eq.bass}` : eq.bass} dB
            </span>
          </div>
          <input
            type="range"
            min={-12}
            max={12}
            step={1}
            value={eq.bass}
            onChange={(e) =>
              updateSettings({
                equalizer: { ...eq, preset: 'Custom', bass: Number(e.target.value) },
              })
            }
            className="w-full musiq-range"
          />
        </div>

        <div className="p-4 rounded-xl border border-zinc-200 dark:border-[#292929] bg-zinc-50 dark:bg-[#121212]">
          <div className="flex items-center justify-between mb-2 text-xs">
            <span className="font-medium text-zinc-700 dark:text-zinc-200">Treble (9.5 kHz High Shelf)</span>
            <span className="font-mono-nums text-zinc-900 dark:text-[var(--musiq-accent)]">
              {eq.treble > 0 ? `+${eq.treble}` : eq.treble} dB
            </span>
          </div>
          <input
            type="range"
            min={-12}
            max={12}
            step={1}
            value={eq.treble}
            onChange={(e) =>
              updateSettings({
                equalizer: { ...eq, preset: 'Custom', treble: Number(e.target.value) },
              })
            }
            className="w-full musiq-range"
          />
        </div>
      </div>

      {/* 5-Band Frequency Sliders */}
      <div className={`grid grid-cols-5 gap-3 p-4 rounded-xl border border-zinc-200 dark:border-[#292929] bg-zinc-50 dark:bg-[#121212] transition-opacity ${eq.enabled ? 'opacity-100' : 'opacity-45 pointer-events-none'}`}>
        {EQ_BAND_FREQUENCIES.map((_, idx) => {
          const val = eq.bands[idx] ?? 0;
          return (
            <div key={BAND_LABELS[idx]} className="flex flex-col items-center gap-2">
              <span className="font-mono-nums text-xs text-zinc-800 dark:text-zinc-200">
                {val > 0 ? `+${val}` : val}
              </span>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={val}
                aria-label={`${BAND_LABELS[idx]} gain`}
                onChange={(e) => updateBand(idx, Number(e.target.value))}
                className="w-full musiq-range"
              />
              <span className="font-mono-nums text-[11px] text-zinc-500 dark:text-[#A1A1AA] text-center">
                {BAND_LABELS[idx]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
