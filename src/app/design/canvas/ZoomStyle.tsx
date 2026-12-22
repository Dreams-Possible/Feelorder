// 画布缩放补偿只作用于名称、概览外框和父框正文色块，避免根节点的变量沿整棵树继承。
import {
    useStore,
    type ReactFlowState,
} from "@xyflow/react";

import { geometry } from "../geometry";

// 名称达到自然字号后，继续放大只需 React Flow 缩放画布。
function styleZoom(state: ReactFlowState) {
    const natural = geometry.node.minTitleFontSize / geometry.node.titleFontSize;
    return Math.min(state.transform[2], Math.max(geometry.canvas.fullZoom, natural));
}

// 每张画布独立订阅倍率，规则随画布卸载。尺寸先折算到画布坐标，保持屏幕字号和边框连续。
export function ZoomStyle({ canvasId }: { canvasId: string }) {
    const zoom = useStore(styleZoom);
    const title = Math.max(geometry.node.titleFontSize, geometry.node.minTitleFontSize / zoom);
    const scope = `[data-canvas="${canvasId}"]`;
    let rules = `${scope} .contract-node strong { font-size: ${title}px; }`;
    if (zoom < geometry.canvas.titleZoom) {
        const radius = geometry.canvas.overviewRadius / zoom;
        const border = geometry.node.borderWidth / zoom;
        rules += `
            ${scope} .contract-node {
                border-radius: ${radius}px;
                box-shadow: inset 0 0 0 ${border}px var(--frame-color);
            }
            ${scope} .overview-parent pre.module-content::before {
                inset: 0 ${border}px ${border}px;
                border-radius: 0 0 ${radius}px ${radius}px;
            }`;
    }
    return <style>{rules}</style>;
}
