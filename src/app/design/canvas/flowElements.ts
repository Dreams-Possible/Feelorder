// 将当前图和全部后代转换为 React Flow 父子节点及默认连线，不写入文档。
import type {
    Dimensions,
    Edge,
    ResizeParams,
} from "@xyflow/react";

import type {
    Diagram,
    Module,
} from "../../share/document";
import type { indexModules } from "../hierarchy";

import type { ContractNodeType } from "./ContractNode";
import {
    nestedLayout,
    type ContentArea,
} from "./nestedLayout";
import {
    handleId,
    portsMatch,
    projectConnections,
    type BoundaryIds,
    type projectModules,
} from "./subgraphView";

// 同一节点沿用 React Flow 的真实测量和正在进行的拖动。切换层级时移除原层节点。
export function buildNodes(
    current: ContractNodeType[],
    view: ReturnType<typeof projectModules>,
    index: ReturnType<typeof indexModules>,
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
    const existing = new Map<
        string,
        ContractNodeType
    >();
    const areas = new Map<
        string,
        ContentArea
    >();
    for (const node of current) {
        existing.set(
            node.data.module.id,
            node,
        );
        if (node.data.content) areas.set(
            node.data.module.id,
            node.data.content,
        );
    }
    const {
        positions,
        boxes,
    } = nestedLayout(
        view,
        index,
        diagram.layout,
        sizes,
        areas,
    );
    return view.modules.map((module): ContractNodeType => {
        const id = module.id;
        const size = boxes.get(id)!;
        const boundary = view.boundaries.get(id);
        const previous = existing.get(id);
        const active = selected.includes(id);
        // 当前独立视图的根没有父框。内嵌节点只需加上直属父框的内容留白。
        const parent = boxes.get(module.parentId)?.content;
        let position = positions.get(id)!;
        let extent: ContractNodeType["extent"];
        let parentId: string | undefined;
        if (parent) {
            parentId = encodeURIComponent(module.parentId);
            position = {
                x: position.x + parent.origin.x,
                y: position.y + parent.origin.y,
            };
            extent = [
                [
                    parent.inset.x,
                    parent.inset.y,
                ],
                [
                    Infinity,
                    Infinity,
                ],
            ];
        }
        if (previous?.dragging || previous?.resizing) position = previous.position;
        return {
            ...previous,
            // React Flow 用编号查找 DOM 元素，外部文件的引号等字符只在这里编码。
            id: encodeURIComponent(id),
            position,
            parentId,
            extent,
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
                content: size.content,
                origin: parent?.origin,
                resizable: active && selected.length === 1 && !boundary && !module.subgraph,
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
    scopes: ReadonlySet<string>,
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
        scopes,
        scope,
        ids,
    );
    return links.map((link) => {
        // 连接所属图的封装模块使用朝内手柄，其他端点使用普通手柄。
        const edge: Edge = {
            id: link.id,
            source: encodeURIComponent(link.from.moduleId),
            sourceHandle: handleId(
                link.from.portId,
                link.from.moduleId === link.scopeId,
            ),
            target: encodeURIComponent(link.to.moduleId),
            targetHandle: handleId(
                link.to.portId,
                link.to.moduleId === link.scopeId,
            ),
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
        // 子图的直通连接两端都在同一外框内，连线须显示在该框背景上方。
        if (link.from.moduleId === link.scopeId && link.to.moduleId === link.scopeId) {
            edge.zIndex = 1;
        }
        if (!portsMatch(
            modules,
            link.scopeId,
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
