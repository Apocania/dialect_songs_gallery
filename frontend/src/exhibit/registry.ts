import { lazy } from 'react';
// Register new chapter components here; content controls ordering, styling and visibility.
export const chapterRegistry = {
  materials: lazy(() => import('./Materials')),
  background: lazy(() => import('./Background')),
  research: lazy(() => import('../research/ResearchPage')),
};
