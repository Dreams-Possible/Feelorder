// 只响应明确的全图或模块定位请求。编辑、选择和平移都保留用户视口。
import {
    useEffect,
    type RefObject,
} from "react";
import {
    useNodesInitialized,
    useReactFlow,
} from "@xyflow/react";

import { geometry } from "../geometry";

import type { ContractNodeType } from "./ContractNode";

// 控制栏和导航入口使用相同的全图留白。
export const fitOptions = {
    // 全图范围包括概览中暂时隐藏的模块与端子，缩放往返时使用相同边界。
    includeHiddenNodes: true,
    padding: geometry.canvas.fitPadding,
    maxZoom: geometry.canvas.overviewMaxZoom,
};

// 空编号表示适配当前层，未指定编号表示继续使用当前视口。
export function useViewportNavigation(
    nodes: ContractNodeType[],
    scope: string,
    focusId: string | undefined,
    panel: RefObject<HTMLElement | null>,
    onFocused: () => void,
) {
    const ready = useNodesInitialized();
    const flow = useReactFlow<ContractNodeType>();
    useEffect(
        () => {
            if (focusId === undefined || !flow.viewportInitialized) return;
            if (!nodes.length || nodes[0].data.module.parentId !== scope || !ready) return;
            if (!focusId) {
                void flow.fitView(fitOptions);
            } else {
                // 定位后按原始字号阅读，避开当前已经打开的属性窗口。
                const target = flow.getNode(encodeURIComponent(focusId));
                if (!target || target.data.module.parentId !== scope) return;
                const bounds = flow.getNodesBounds([target.id]);
                let x = bounds.x + bounds.width / 2;
                const box = panel.current;
                if (box?.parentElement) {
                    const left = box.offsetLeft;
                    const width = box.parentElement.clientWidth;
                    const right = width - left - box.offsetWidth;
                    if (left > right) x += (width - left) / 2;
                    else x -= (width - right) / 2;
                }
                void flow.setCenter(
                    x,
                    bounds.y + bounds.height / 2,
                    { zoom: geometry.canvas.overviewMaxZoom },
                );
            }
            onFocused();
        },
        [
            nodes,
            scope,
            focusId,
            panel,
            ready,
            flow,
            onFocused,
        ],
    );
}
