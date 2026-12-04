import type { BubbleColor, FloralIntensity, ThemePresetId } from '../types/board';

export interface ThemePresetDefinition {
  id: ThemePresetId;
  name: string;
  description: string;
  swatches: [string, string, string, string];
  vars: Record<string, string>;
}

export const THEME_PRESETS: Record<ThemePresetId, ThemePresetDefinition> = {
  lavanda: {
    id: 'lavanda',
    name: 'Lavanda Orgánica',
    description: 'Pizarra malva profunda con acentos lavanda y salvia',
    swatches: ['#2C2C35', '#613766', '#C3A6D4', '#A2C69D'],
    vars: {
      '--color-mauve-slate': '#2C2C35',
      '--color-surface': '#2C2C35',
      '--color-on-surface': '#F2EFFB',
      '--color-surface-container': '#363541',
      '--color-on-surface-container': '#F2EFFB',
      '--color-surface-container-high': '#434150',
      '--color-on-surface-container-high': '#FFFBFF',
      '--color-pebble-card': '#F7F3FA',
      '--color-on-pebble-card': '#1A1A1A',
      '--color-pebble-muted': '#5E5560',
      '--color-column-header': '#613766',
      '--color-on-column-header': '#FFFFFF',
      '--color-primary': '#613766',
      '--color-on-primary': '#FFFFFF',
      '--color-primary-soft': '#C3A6D4',
      '--color-on-primary-soft': '#1A1A1A',
      '--color-soft-lilac': '#C3A6D4',
      '--color-deep-purple': '#9B6B9E',
      '--color-secondary': '#A2C69D',
      '--color-on-secondary': '#1A1A1A',
      '--color-secondary-container': '#2F4E2E',
      '--color-on-secondary-container': '#D5FBCF',
      '--color-sage-green': '#A2C69D',
      '--color-outline': '#998D97',
      '--color-outline-variant': '#4D444C',
    },
  },
  salvia: {
    id: 'salvia',
    name: 'Bosque Salvia',
    description: 'Verde botánico sereno con lavanda suave',
    swatches: ['#212B28', '#2E5B48', '#A8D5BA', '#C8B6E2'],
    vars: {
      '--color-mauve-slate': '#212B28',
      '--color-surface': '#212B28',
      '--color-on-surface': '#EFF7F2',
      '--color-surface-container': '#2A3733',
      '--color-on-surface-container': '#EFF7F2',
      '--color-surface-container-high': '#354540',
      '--color-on-surface-container-high': '#FFFFFF',
      '--color-pebble-card': '#F5F9F6',
      '--color-on-pebble-card': '#18221E',
      '--color-pebble-muted': '#4F615A',
      '--color-column-header': '#2E5B48',
      '--color-on-column-header': '#FFFFFF',
      '--color-primary': '#2E5B48',
      '--color-on-primary': '#FFFFFF',
      '--color-primary-soft': '#C8B6E2',
      '--color-on-primary-soft': '#18221E',
      '--color-soft-lilac': '#C8B6E2',
      '--color-deep-purple': '#7E649B',
      '--color-secondary': '#A8D5BA',
      '--color-on-secondary': '#14221B',
      '--color-secondary-container': '#234436',
      '--color-on-secondary-container': '#D9F8E6',
      '--color-sage-green': '#A8D5BA',
      '--color-outline': '#8AA096',
      '--color-outline-variant': '#3D504A',
    },
  },
  amatista: {
    id: 'amatista',
    name: 'Atardecer Amatista',
    description: 'Ciruela nocturnal cálido con pétalos rosados',
    swatches: ['#282234', '#723C78', '#E0B2D8', '#B1CFA3'],
    vars: {
      '--color-mauve-slate': '#282234',
      '--color-surface': '#282234',
      '--color-on-surface': '#F7EFFA',
      '--color-surface-container': '#342C44',
      '--color-on-surface-container': '#F7EFFA',
      '--color-surface-container-high': '#413754',
      '--color-on-surface-container-high': '#FFFBFF',
      '--color-pebble-card': '#FBF5FC',
      '--color-on-pebble-card': '#1D1724',
      '--color-pebble-muted': '#63536B',
      '--color-column-header': '#723C78',
      '--color-on-column-header': '#FFFFFF',
      '--color-primary': '#723C78',
      '--color-on-primary': '#FFFFFF',
      '--color-primary-soft': '#E0B2D8',
      '--color-on-primary-soft': '#1D1724',
      '--color-soft-lilac': '#E0B2D8',
      '--color-deep-purple': '#A96EB0',
      '--color-secondary': '#B1CFA3',
      '--color-on-secondary': '#172115',
      '--color-secondary-container': '#304C2C',
      '--color-on-secondary-container': '#DBF7CE',
      '--color-sage-green': '#B1CFA3',
      '--color-outline': '#A390AD',
      '--color-outline-variant': '#524461',
    },
  },
  claro: {
    id: 'claro',
    name: 'Porcelana Lavanda',
    description: 'Fondo claro luminoso con bordes florales suaves',
    swatches: ['#EFEAF5', '#613766', '#845996', '#5F8D5A'],
    vars: {
      '--color-mauve-slate': '#EFEAF5',
      '--color-surface': '#EFEAF5',
      '--color-on-surface': '#231C2B',
      '--color-surface-container': '#F8F5FC',
      '--color-on-surface-container': '#231C2B',
      '--color-surface-container-high': '#FFFFFF',
      '--color-on-surface-container-high': '#1A1520',
      '--color-pebble-card': '#FFFFFF',
      '--color-on-pebble-card': '#1A1A1A',
      '--color-pebble-muted': '#5E5560',
      '--color-column-header': '#613766',
      '--color-on-column-header': '#FFFFFF',
      '--color-primary': '#613766',
      '--color-on-primary': '#FFFFFF',
      '--color-primary-soft': '#C3A6D4',
      '--color-on-primary-soft': '#1A1A1A',
      '--color-soft-lilac': '#6B487B',
      '--color-deep-purple': '#7D4B84',
      '--color-secondary': '#9DC498',
      '--color-on-secondary': '#142113',
      '--color-secondary-container': '#2F4E2E',
      '--color-on-secondary-container': '#E7FDE3',
      '--color-sage-green': '#7FA97A',
      '--color-outline': '#7E7287',
      '--color-outline-variant': '#D6CBE0',
    },
  },
};

export function applyThemePreset(presetId: ThemePresetId): void {
  const preset = THEME_PRESETS[presetId] ?? THEME_PRESETS.lavanda;
  const root = document.documentElement;
  Object.entries(preset.vars).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });
}

export const FLORAL_INTENSITY_OPACITY: Record<FloralIntensity, { frame: string; corner: string }> = {
  soft: { frame: 'opacity-45', corner: 'opacity-50' },
  medium: { frame: 'opacity-70', corner: 'opacity-75' },
  vivid: { frame: 'opacity-90', corner: 'opacity-95' },
};

export function getSelfBubbleClasses(color: BubbleColor): string {
  if (color === 'lilac') return 'bg-primary-soft text-on-primary-soft';
  if (color === 'plum') return 'bg-primary text-on-primary';
  return 'bg-secondary text-on-secondary';
}
