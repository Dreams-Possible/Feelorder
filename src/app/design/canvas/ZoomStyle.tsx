// 画布缩放补偿只作用于名称、概览外框和父框正文色块，避免根节点的变量沿整棵树继承。
import {
    useStore,
    type ReactFlowState,
} from "@xyflow/react";

import { geometry } from "../geometry";

// 100% 以上按画布比例放大，只有缩小时才需要补偿选中轮廓。
function styleZoom(state: ReactFlowState) {
    return Math.min(state.transform[2], 1);
}

// 每张画布独立订阅倍率，规则随画布卸载。尺寸先折算到画布坐标，保持屏幕字号和边框连续。
export function ZoomStyle({ canvasId, portId }: { canvasId: string; portId?: string }) {
    const zoom = useStore(styleZoom);
    const title = Math.max(geometry.node.titleFontSize, geometry.node.minTitleFontSize / zoom);
    const scope = `[data-canvas="${canvasId}"]`;
    let rules = `${scope} .contract-node strong { font-size: ${title}px; }`;
    // 基础边框继续参与模块布局，只向外补足选中时的宽度。
    const extra = geometry.node.selectedBorderWidth / zoom - geometry.node.borderWidth;
    rules += `${scope} .contract-node.is-selected {
        --selection-extra: ${extra}px;
        --selection-halo: ${extra + geometry.node.selectedHaloWidth / zoom}px;
    }`;
    if (portId) {
        // 搜索定位只高亮选中模块内的目标端口，同一编号在其他模块中仍可复用。
        rules += `${scope} .contract-node.is-selected [data-port-id="${CSS.escape(portId)}"] {
            background: color-mix(in srgb, var(--accent) 14%, transparent);
            box-shadow: inset 0 0 0 1px var(--accent);
        }`;
    }
    if (zoom < geometry.canvas.titleZoom) {
        const radius = geometry.canvas.overviewRadius / zoom;
        const border = geometry.node.borderWidth / zoom;
        rules += `
            ${scope} .contract-node {
                border-radius: ${radius}px;
            }
            ${scope} .contract-node:not(.is-selected) {
                box-shadow: inset 0 0 0 ${border}px var(--frame-color);
            }
            ${scope} .overview-parent pre.module-content::before {
                inset: 0 ${border}px ${border}px;
                border-radius: 0 0 ${radius}px ${radius}px;
            }`;
    }
    return <style>{rules}</style>;
}
