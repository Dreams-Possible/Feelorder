// 把一层的业务对象转换成 React Flow 节点与默认连线，不写入文档。
import type {
    Dimensions,
    Edge,
    ResizeParams,
} from "@xyflow/react";

import type {
    Diagram,
    Module,
} from "../../share/document";

import type { ContractNodeType } from "./ContractNode";
import { nodeGeometry } from "./nodeGeometry";
import {
    indexLayout,
    portsMatch,
    projectConnections,
    projectPositions,
    type BoundaryIds,
    type projectModules,
} from "./subgraphView";

// 同一节点沿用 React Flow 的真实测量和正在进行的拖动。切换层级时移除原层节点。
export function buildNodes(
    current: ContractNodeType[],
    view: ReturnType<typeof projectModules>,
    diagram: Diagram,
    sizes: ReadonlyMap<
        string,
        Dimensions
    >,
    selected: string[],
    onEnter: (id: string) => void,
    onResizeEnd: (
        id: string,
        size: ResizeParams,
    ) => void,
): ContractNodeType[] {
    const types = new Map(diagram.types.map((type) => {
        return [
            type.id,
            type,
        ];
    }));
    const dimensions = new Map(view.modules.map((module) => {
        const minimum = nodeGeometry(module);
        const size = sizes.get(module.id);
        return [
            module.id,
            {
                minimum,
                width: Math.max(
                    minimum.width,
                    size?.width ?? 0,
                ),
                height: Math.max(
                    minimum.height,
                    size?.height ?? 0,
                ),
            },
        ];
    }));
    const positions = projectPositions(
        view,
        indexLayout(diagram.layout),
        dimensions,
    );
    const existing = new Map(current.map((node) => {
        return [
            node.data.module.id,
            node,
        ];
    }));
    return view.modules.map((module) => {
        const id = module.id;
        const size = dimensions.get(id)!;
        const boundary = view.boundaries.get(id);
        const previous = existing.get(id);
        const active = selected.includes(id);
        let position = positions.get(id)!;
        if (previous?.dragging || previous?.resizing) position = previous.position;
        return {
            ...previous,
            // React Flow 用编号查找 DOM 元素，外部文件的引号等字符只在这里编码。
            id: encodeURIComponent(id),
            position,
            type: "contract",
            width: size.width,
            height: size.height,
            selected: active,
            selectable: !boundary,
            draggable: !boundary,
            deletable: !boundary,
            data: {
                module,
                types,
                minimum: size.minimum,
                boundary,
                resizable: active && selected.length === 1 && !boundary,
                onEnter,
                onResizeEnd,
            },
        };
    });
}

// 默认曲线保留独立的可选中区域，类型不一致的旧连线额外标出原因。
export function buildEdges(
    diagram: Diagram,
    scope: string,
    ids: BoundaryIds,
    modules: ReadonlyMap<
        string,
        Module
    >,
    selectedEdge: string | null,
    label: string,
    warning: string,
    onSelectEdge: (id: string) => void,
): Edge[] {
    const links = projectConnections(
        diagram.connections,
        scope,
        ids,
    );
    return links.map((link) => {
        const edge: Edge = {
            id: link.id,
            source: encodeURIComponent(link.from.moduleId),
            sourceHandle: encodeURIComponent(link.from.portId),
            target: encodeURIComponent(link.to.moduleId),
            targetHandle: encodeURIComponent(link.to.portId),
            selected: selectedEdge === link.id,
            selectable: false,
            ariaRole: "button",
            ariaLabel: label.replace(
                "{id}",
                link.id,
            ),
            domAttributes: {
                // 键盘选择与右键选择都不主动打开属性窗口。
                onKeyDown(event) {
                    if (
                        event.key === "Enter" ||
                        event.key === " " ||
                        event.key === "ContextMenu" ||
                        (event.shiftKey && event.key === "F10")
                    ) {
                        event.preventDefault();
                        onSelectEdge(link.id);
                    }
                },
            },
        };
        if (!portsMatch(
            modules,
            link.from,
            link.to,
        )) {
            edge.className = "connection-warning";
            edge.label = warning;
            edge.labelShowBg = false;
        }
        return edge;
    });
}
