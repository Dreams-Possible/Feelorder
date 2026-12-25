// 只响应明确的导航请求。编辑、选择和平移都保留用户视口。
import { useEffect, type RefObject } from "react";
import { useNodesInitialized, useReactFlow, useStore, type Edge } from "@xyflow/react";

import type { DesignTarget } from "../../share/navigation";
import { geometry } from "../geometry";
import type { ContractNodeType } from "./ContractNode";
import { handleId } from "./moduleView";

export const fitOptions = {
    includeHiddenNodes: true,
    padding: geometry.canvas.fitPadding,
    maxZoom: geometry.canvas.overviewMaxZoom,
};

// 仅在用户点击正文结果时排版一次命中行之前的文本，包含自动换行。
// 节点可能在可视范围外，不能依赖它的文本框已经挂载。
function contentY(root: HTMLElement, node: ContractNodeType, offset: number) {
    const { minimum, module } = node.data;
    const { borderWidth, contentLineHeight, detailFontSize, inset, textPadding } = geometry.node;
    const measure = document.createElement("pre");
    measure.className = "module-content content-measure";
    measure.style.width = (node.width ?? minimum.width) - borderWidth * 2 + "px";
    measure.style.setProperty("--node-inset", inset + "px");
    measure.style.setProperty("--node-border-width", borderWidth + "px");
    measure.style.setProperty("--node-detail-size", detailFontSize + "px");
    measure.style.setProperty("--content-line-height", contentLineHeight + "px");
    measure.style.setProperty("--node-text-padding", textPadding + "px");
    measure.textContent = module.content.replace(/\r\n?/g, "\n").slice(0, offset + 1);
    root.append(measure);
    const height = measure.offsetHeight;
    measure.remove();
    return (node.height ?? minimum.height) - minimum.contentHeight - borderWidth
        + height - textPadding - contentLineHeight / 2;
}

// 等待目标层的节点和连线同步完成。进入模块后，连线的两端可能变为左右临时接口。
export function useViewportNavigation(
    nodes: ContractNodeType[],
    edges: Edge[],
    scope: string,
    focus: DesignTarget | undefined,
    panel: RefObject<HTMLElement | null>,
    onFocused: () => void,
) {
    const ready = useNodesInitialized();
    const flow = useReactFlow<ContractNodeType>();
    const root = useStore((state) => state.domNode);
    useEffect(() => {
        if (!focus || !flow.viewportInitialized || !ready) return;
        if (!nodes.length || nodes[0].data.module.parentId !== scope) return;
        if (!focus.id) {
            void flow.fitView(fitOptions);
        } else if (focus.kind === "connection") {
            const edge = edges.find((item) => item.id === focus.id && item.selected);
            if (!edge || !flow.getNode(edge.source) || !flow.getNode(edge.target)) return;
            void flow.fitView({
                ...fitOptions,
                nodes: [{ id: edge.source }, { id: edge.target }],
            });
        } else {
            const id = focus.kind === "port" ? focus.moduleId : focus.id;
            const target = flow.getInternalNode(encodeURIComponent(id));
            if (!target || target.data.module.parentId !== scope) return;
            const bounds = flow.getNodesBounds([target.id]);
            let x = bounds.x + bounds.width / 2;
            let y = bounds.y + bounds.height / 2;
            if (focus.kind === "port") {
                const handles = target.internals.handleBounds;
                const key = handleId(focus.id, false);
                const port = handles?.source?.find((h) => h.id === key)
                    ?? handles?.target?.find((h) => h.id === key);
                if (port) {
                    x = bounds.x + port.x + port.width / 2;
                    y = bounds.y + port.y + port.height / 2;
                }
            } else if (root && focus.contentOffset !== undefined) {
                y = bounds.y + contentY(root, target, focus.contentOffset);
            } else if (root && bounds.height > root.clientHeight) {
                // 长正文和大容器的几何中心可能只有空白，优先展示标题。
                y = bounds.y + target.data.minimum.headingHeight;
            }
            const box = panel.current;
            if (box?.parentElement) {
                const left = box.offsetLeft;
                const width = box.parentElement.clientWidth;
                const right = width - left - box.offsetWidth;
                x += left > right ? (width - left) / 2 : -(width - right) / 2;
            }
            void flow.setCenter(x, y, { zoom: geometry.canvas.overviewMaxZoom });
        }
        onFocused();
    }, [nodes, edges, scope, focus, ready, flow, root, panel, onFocused]);
}
