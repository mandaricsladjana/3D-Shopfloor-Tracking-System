# SM Shopfloor 3D — Power BI custom visual

The live, rotatable 3D factory from the SM Analytics web app, running inside Power BI.
The scene code is the web app's own (`../../sm-analytics-shopfloor/src/components/scene`), bundled
by `src/powerbi/visualEntry.jsx` into `lib/shopfloor3d.js`; `src/visual.ts` feeds it one row per line
from the model.

| Role | Bound to |
|---|---|
| Line code | `Line[Line Code]` (also the drill-through field) |
| PPM · FPY · Produced · Scrap rate · COPQ · Complaints · Status level | `_Measures` |

Interaction: drag to rotate · right-drag to pan · scroll or + / − to zoom · ⟲ resets the view ·
hover a line for KPIs · click to focus the camera and cross-filter · right-click → Drill through.

## Rebuild

```powershell
npm install
npm run build:scene   # bundles the three.js scene from the web app
npm run package       # → dist/<guid>.1.0.0.0.pbiviz
node ..\tools\build-report.mjs   # unpacks it into the report (CustomVisuals/) and registers it
```

The `.pbiviz` in `dist/` can also be imported by hand: Visualizations pane → … → Import a visual from a file.
