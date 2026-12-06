import { videoFlier } from '../templates/builtInTemplates';
import { toThemed, type ThemedFlier } from '../theme/flierTheme';
import { kizombaPreset } from './kizomba';

/** The 4 Kizomba preset fliers, themed, as "Load Kizomba preset" brings them in. */
export const presetSet = (): ThemedFlier[] => kizombaPreset().map((d) => toThemed(d));

/** The fliers a visit starts with: the saved ones, else the one dance-video flier. */
export const startFliers = (saved: ThemedFlier[] | null | undefined): ThemedFlier[] => saved ?? [videoFlier()];
