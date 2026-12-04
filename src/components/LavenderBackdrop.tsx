import {
  LAVENDER_BORDER_FRAME_URL,
  LAVENDER_CORNER_SPRIG_URL,
} from '../data/initialData';
import { FLORAL_INTENSITY_OPACITY } from '../lib/themes';
import type { FloralIntensity, ThemePresetId } from '../types/board';

interface LavenderBackdropProps {
  intensity?: FloralIntensity;
  themePreset?: ThemePresetId;
}

export function LavenderBackdrop({
  intensity = 'medium',
  themePreset = 'lavanda',
}: LavenderBackdropProps) {
  const levels = FLORAL_INTENSITY_OPACITY[intensity] ?? FLORAL_INTENSITY_OPACITY.medium;
  const isLight = themePreset === 'claro';

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Main full-perimeter lavender flowers border framing all four viewport edges */}
      <img
        src={LAVENDER_BORDER_FRAME_URL}
        alt=""
        referrerPolicy="no-referrer"
        className={`w-full h-full object-cover ${
          isLight ? 'opacity-25 saturate-90' : `${levels.frame} mix-blend-lighten`
        }`}
      />

      {/* Rich lavender corner sprigs anchoring the 4 primary edges */}
      <img
        src={LAVENDER_CORNER_SPRIG_URL}
        alt=""
        referrerPolicy="no-referrer"
        className={`hidden sm:block absolute -bottom-6 -left-6 w-52 md:w-72 h-52 md:h-72 object-contain ${
          isLight ? 'opacity-25' : `${levels.corner} mix-blend-lighten`
        }`}
      />
      <img
        src={LAVENDER_CORNER_SPRIG_URL}
        alt=""
        referrerPolicy="no-referrer"
        className={`hidden sm:block absolute -bottom-6 -right-6 w-52 md:w-72 h-52 md:h-72 object-contain -scale-x-100 ${
          isLight ? 'opacity-25' : `${levels.corner} mix-blend-lighten`
        }`}
      />
      <img
        src={LAVENDER_CORNER_SPRIG_URL}
        alt=""
        referrerPolicy="no-referrer"
        className={`hidden md:block absolute -top-8 -left-8 w-44 lg:w-56 h-44 lg:h-56 object-contain -scale-y-100 ${
          isLight ? 'opacity-20' : 'opacity-45 mix-blend-lighten'
        }`}
      />
      <img
        src={LAVENDER_CORNER_SPRIG_URL}
        alt=""
        referrerPolicy="no-referrer"
        className={`hidden md:block absolute -top-8 -right-8 w-44 lg:w-56 h-44 lg:h-56 object-contain -scale-x-100 -scale-y-100 ${
          isLight ? 'opacity-20' : 'opacity-45 mix-blend-lighten'
        }`}
      />

      {/* Soft radial center veil so the Kanban columns remain calm and crystal-clear while the floral borders shine */}
      <div
        className="absolute inset-0"
        style={{
          background: isLight
            ? 'radial-gradient(ellipse 72% 72% at 50% 50%, rgba(239,234,245,0.92) 38%, rgba(239,234,245,0.35) 100%)'
            : 'radial-gradient(ellipse 74% 74% at 50% 50%, color-mix(in srgb, var(--color-surface) 88%, transparent) 38%, color-mix(in srgb, var(--color-surface) 22%, transparent) 100%)',
        }}
      />
    </div>
  );
}
