// Milestone 61b, the figure study: two review switches in the URL, stored
// nowhere. `figure=stylised|realistic` picks which archer the Longbow is
// drawn with, and `scale=1|1.2|1.4|1.6` draws every figure that much larger
// than life. Kyle picks on his iPhone; until then the default is the look as
// it was. Only what is drawn changes: stands, footprints, taps, ranges and
// the sim do not.
import type { EnemyKind, ModelName, TowerKind } from './tables';

export const FIGURES = ['stylised', 'realistic'] as const;
export const SCALES = [1, 1.2, 1.4, 1.6] as const;
export type FigureStyle = typeof FIGURES[number];

export interface Study {
  figure: FigureStyle;
  scale: number;
}

export const NO_STUDY: Study = { figure: 'stylised', scale: 1 };

/** The study a page's query asks for. Anything not on the lists is the default. */
export function parseStudy(search: string): Study {
  const params = new URLSearchParams(search);
  const figure = FIGURES.find((name) => name === params.get('figure')) ?? NO_STUDY.figure;
  const scale = SCALES.find((value) => value === Number(params.get('scale'))) ?? NO_STUDY.scale;
  return { figure, scale };
}

/** The realistic counterpart of a stylised figure's model, where one has been made. */
const REALISTIC: Partial<Record<ModelName, ModelName>> = { archer: 'archerRealistic' };

/**
 * Change the tables to the study's figures, once, before a view is made.
 * A tower's figure grows on a stand that does not: the stand keeps the size
 * it had, and the figure's feet stay on top of it.
 */
export function applyStudy(study: Study, towers: Partial<Record<string, TowerKind>>, enemies: Partial<Record<string, EnemyKind>>): void {
  for (const kind of Object.values(towers)) {
    if (!kind) continue;
    if (study.figure === 'realistic') kind.model = REALISTIC[kind.model] ?? kind.model;
    kind.standScale = kind.standScale ?? kind.scale;
    kind.lift = (kind.lift * kind.scale) / (kind.standScale * study.scale);
    kind.scale = kind.standScale * study.scale;
  }
  for (const kind of Object.values(enemies)) {
    if (kind) kind.scale *= study.scale;
  }
}

/** The models a visit does not draw, so it does not fetch them. */
export function unusedModels(study: Study): ModelName[] {
  return study.figure === 'realistic' ? Object.keys(REALISTIC) as ModelName[] : Object.values(REALISTIC);
}
