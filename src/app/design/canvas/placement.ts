// 新模块优先放在视口中心附近，右键粘贴时优先靠近点击位置。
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
    preferred?: XYPosition,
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
    // 右键位置是整组左上角的目标坐标，其他入口仍将整组居中。
    const target = preferred ?? {
        x: view.x + (view.width - size.width) / 2,
        y: view.y + (view.height - size.height) / 2,
    };
    const maxX = view.x + view.width - size.width;
    const maxY = view.y + view.height - size.height;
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
    // 目标靠近边缘时，一并检查能放下整组的最近一行。
    const rows = new Set([target.y]);
    if (preferred) rows.add(Math.max(view.y, Math.min(target.y, maxY)));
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
        return Math.abs(a - target.y) - Math.abs(b - target.y);
    });
    for (const y of sorted) {
        const dy = (y - target.y) ** 2;
        if (dy > bestVisible) break;
        const inside = y >= view.y && y <= maxY;
        if (!inside && dy >= best) continue;
        let left = -Infinity;
        function consider(right: number) {
            if (left > right) return;
            let x = Math.max(left, Math.min(target.x, right));
            // 仅在空位与视口相交时向内收，避免把副本移入障碍物。
            if (preferred && inside && maxX >= view.x && left <= maxX && right >= view.x) {
                x = Math.max(view.x, Math.min(x, maxX));
            }
            const distance = (x - target.x) ** 2 + dy;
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
                x <= maxX &&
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
        position: visible ?? nearest ?? target,
        focus: !visible,
    };
}
