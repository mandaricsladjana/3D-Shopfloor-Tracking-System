"use strict";

// SM Shopfloor 3D — Power BI custom visual.
// Hosts the live 3D factory scene from the SM Analytics web app (bundled into lib/shopfloor3d.js)
// and feeds it one row per production line from the model: status level and the KPIs shown on hover.
// Click a line: camera focuses it and the report cross-filters. Right-click: Power BI context menu
// (Drill through → Line Quality Dashboard / Line Quality Management).
import powerbi from "powerbi-visuals-api";
import "./../style/visual.less";
import { mount, LineRow, SceneHandle } from "../lib/shopfloor3d.js";

import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual = powerbi.extensibility.visual.IVisual;
import IVisualHost = powerbi.extensibility.visual.IVisualHost;
import ISelectionManager = powerbi.extensibility.ISelectionManager;
import ISelectionId = powerbi.visuals.ISelectionId;
import DataView = powerbi.DataView;

const ROLES = ["ppm", "fpy", "produced", "scrapRate", "copq", "complaints", "status"] as const;

// "LINE 05" / "L05" / "5" → "L05" (the scene's line id)
function toLineId(code: unknown): string | null {
    const m = String(code ?? "").match(/(\d+)/);
    return m ? "L" + m[1].padStart(2, "0") : null;
}

export class Visual implements IVisual {
    private host: IVisualHost;
    private selection: ISelectionManager;
    private scene: SceneHandle;
    private rows: LineRow[] = [];
    private ids = new Map<string, ISelectionId>();
    private selectedId: string | null = null;

    constructor(options: VisualConstructorOptions) {
        this.host = options.host;
        this.selection = this.host.createSelectionManager();
        const root = document.createElement("div");
        root.className = "sm-shopfloor-3d";
        options.element.appendChild(root);

        this.scene = mount(root, {
            select: (lineId) => {
                const id = lineId ? this.ids.get(lineId) : undefined;
                this.selectedId = id ? lineId : null;
                (id ? this.selection.select(id) : this.selection.clear()).then(() => undefined);
                this.render();
            },
            contextMenu: (lineId, x, y) => {
                const id = lineId ? this.ids.get(lineId) : undefined;
                this.selection.showContextMenu(id ?? {}, { x, y });
            },
        });
        // Another visual cleared the selection (or bookmarks changed it)
        this.selection.registerOnSelectCallback((ids: ISelectionId[]) => {
            if (!ids.length) {
                this.selectedId = null;
                this.render();
            }
        });
    }

    public update(options: VisualUpdateOptions): void {
        const dv: DataView | undefined = options.dataViews?.[0];
        const cat = dv?.categorical?.categories?.[0];
        this.rows = [];
        this.ids.clear();
        if (cat) {
            const values = dv.categorical.values ?? ([] as unknown as powerbi.DataViewValueColumns);
            const byRole = (role: string) => values.find((v) => v.source.roles?.[role]);
            const cols = Object.fromEntries(ROLES.map((r) => [r, byRole(r)]));
            const num = (r: string, i: number): number => {
                const v = cols[r]?.values[i];
                return v == null ? 0 : Number(v);
            };
            cat.values.forEach((code, i) => {
                const id = toLineId(code);
                if (!id) return;
                this.ids.set(id, this.host.createSelectionIdBuilder().withCategory(cat, i).createSelectionId());
                const status = cols.status?.values[i];
                this.rows.push({
                    id,
                    ppm: num("ppm", i),
                    fpy: num("fpy", i),
                    produced: num("produced", i),
                    scrapRate: num("scrapRate", i),
                    copq: num("copq", i),
                    complaints: num("complaints", i),
                    statusLevel: status == null ? null : Number(status),
                });
            });
        }
        if (this.selectedId && !this.ids.has(this.selectedId)) this.selectedId = null;
        this.render();
    }

    private render(): void {
        this.scene.update(this.rows, this.selectedId);
    }

    public destroy(): void {
        this.scene.destroy();
    }
}
