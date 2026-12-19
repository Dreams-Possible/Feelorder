// 新模块优先放在视口内靠近中心的空位，不移动文档中已有的模块。
import type {
    ReactFlowInstance,
    Rect,
    XYPosition,
} from "@xyflow/react";

import { geometry } from "../geometry";

import type { ContractNodeType } from "./ContractNode";

// 把属性窗和画布的屏幕范围换算成同一套文档坐标。
function toRect(
    flow: ReactFlowInstance<ContractNodeType>,
    box: DOMRect,
): Rect {
    const origin = flow.screenToFlowPosition({
        x: box.left,
        y: box.top,
    });
    const zoom = flow.getZoom();
    return {
        ...origin,
        width: box.width / zoom,
        height: box.height / zoom,
    };
}

// 将每个障碍物扩张为新模块左上角不能落入的矩形。
export function findPlacement(
    flow: ReactFlowInstance<ContractNodeType>,
    stage: HTMLElement,
    panel: HTMLElement | null,
    size: {
        width: number;
        height: number;
    },
) {
    const view = toRect(
        flow,
        stage.getBoundingClientRect(),
    );
    const gap = geometry.canvas.gridGap / 2;
    const occupied: Rect[] = [];
    // 内部模块使用父框内的坐标，父框已经占用了这片区域。
    for (const node of flow.getNodes()) {
        if (node.parentId) continue;
        occupied.push({
            ...node.position,
            width: node.measured?.width ?? node.width ?? 0,
            height: node.measured?.height ?? node.height ?? 0,
        });
    }
    if (panel) occupied.push(toRect(
        flow,
        panel.getBoundingClientRect(),
    ));
    const center = {
        x: view.x + (view.width - size.width) / 2,
        y: view.y + (view.height - size.height) / 2,
    };
    const obstacles = occupied.map(function expand(box) {
        return {
            left: box.x - size.width - gap,
            right: box.x + box.width + gap,
            top: box.y - size.height - gap,
            bottom: box.y + box.height + gap,
        };
    });
    obstacles.sort((
        a,
        b,
    ) => {
        return a.left - b.left;
    });
    // 最近空位必在中心线或障碍物边缘上。同行只扫描一次互相重叠的禁放区间。
    const rows = new Set([center.y]);
    for (const box of obstacles) {
        rows.add(box.top);
        rows.add(box.bottom);
    }
    let nearest: XYPosition | undefined;
    let visible: XYPosition | undefined;
    let best = Infinity;
    let bestVisible = Infinity;
    const sorted = Array.from(rows).sort((
        a,
        b,
    ) => {
        return Math.abs(a - center.y) - Math.abs(b - center.y);
    });
    for (const y of sorted) {
        const dy = (y - center.y) ** 2;
        if (dy > bestVisible) break;
        const inside = y >= view.y && y + size.height <= view.y + view.height;
        if (!inside && dy >= best) continue;
        let left = -Infinity;
        function consider(right: number) {
            if (left > right) return;
            const x = Math.max(
                left,
                Math.min(
                    center.x,
                    right,
                ),
            );
            const distance = (x - center.x) ** 2 + dy;
            if (distance < best) {
                nearest = {
                    x,
                    y,
                };
                best = distance;
            }
            if (
                inside &&
                x >= view.x &&
                x + size.width <= view.x + view.width &&
                distance < bestVisible
            ) {
                visible = {
                    x,
                    y,
                };
                bestVisible = distance;
            }
        }
        for (const box of obstacles) {
            if (y <= box.top || y >= box.bottom) continue;
            consider(box.left);
            left = Math.max(
                left,
                box.right,
            );
        }
        consider(Infinity);
    }
    return {
        position: visible ?? nearest ?? center,
        focus: !visible,
    };
}
