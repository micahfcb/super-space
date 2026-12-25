import type { Build } from '../geom/types.ts';

export const THEMES = ['teal', 'blue', 'orange', 'charcoal', 'pine', 'sand'] as const;
export type ThemeId = (typeof THEMES)[number];   // edging colour of the family's own set

export interface StageOptions {
  theme: ThemeId;
  reducedMotion: boolean;
  onSnap?: () => void;      // the moment a tile clicks into place
}

export interface Stage {
  /** Explore mode: the 24 tiles rearrange into the finished design. A newer call cancels an older one. */
  show(build: Build, opts?: { instant?: boolean }): Promise<void>;
  /** Guide mode: `placed` tiles (0..n) are in place, the rest wait in the stack. Animates the newest tile when going forward by one. */
  guide(build: Build, placed: number, opts?: { instant?: boolean }): Promise<void>;
  /** Plays the flight of the newest placed tile again. */
  replay(): Promise<void>;
  setTheme(theme: ThemeId): void;
  setReducedMotion(on: boolean): void;
  /** Pixels of the canvas that UI covers, so the model is framed in the free area. */
  setInsets(i: { top: number; right: number; bottom: number; left: number }): void;
  resetView(): void;
  /** A picture of the finished design (object URL, transparent background). Queued, cached per build and theme. */
  thumbnail(build: Build): Promise<string>;
  dispose(): void;
}
// src/stage/index.ts exports: createStage(canvas: HTMLCanvasElement, options: StageOptions): Stage
