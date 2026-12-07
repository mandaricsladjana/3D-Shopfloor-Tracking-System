// Types for the 3D scene bundle built from ../sm-analytics-shopfloor (src/powerbi/visualEntry.jsx).
export interface LineRow {
  id: string
  ppm: number
  fpy: number
  produced: number
  scrapRate: number
  copq: number
  complaints: number
  statusLevel: number | null
}
export interface SceneHost {
  select(lineId: string | null): void
  contextMenu(lineId: string | null, x: number, y: number): void
}
export interface SceneHandle {
  update(rows: LineRow[], selectedId: string | null): void
  destroy(): void
}
export function mount(element: HTMLElement, host: SceneHost): SceneHandle
