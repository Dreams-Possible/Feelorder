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
import { nestedLayout } from "./nestedLayout";
import {
    handleId,
    portsMatch,
    projectConnections,
    type BoundaryIds,
    type Position,
    type projectModules,
} from "./subgraphView";

// 子图重新排版会产生新的坐标对象，只有位置真的改变才需要刷新节点内容。
function samePosition(
    a?: Position,
    b?: Position,
) {
    return a?.x === b?.x && a?.y === b?.y;
}

// 同一节点沿用 React Flow 的真实测量和正在进行的拖动。切换层级时移除原层节点。
export function buildNodes(
    current: ContractNodeType[],
    view: ReturnType<typeof projectModules>,
    index: ReturnType<typeof indexModules>,
    layout: Diagram["layout"],
    sizes: ReadonlyMap<
        string,
        Dimensions
    >,
    types: ContractNodeType["data"]["types"],
    onEnter: (id: string) => void,
    onResizeEnd: (
        id: string,
        size: ResizeParams,
    ) => void,
): ContractNodeType[] {
    const existing = new Map<
        string,
        ContractNodeType
    >();
    for (const node of current) {
        existing.set(
            node.data.module.id,
            node,
        );
    }
    const {
        positions,
        boxes,
    } = nestedLayout(
        view,
        index,
        layout,
        sizes,
        existing,
    );
    return view.modules.map((module): ContractNodeType => {
        const id = module.id;
        const size = boxes.get(id)!;
        const boundary = view.boundaries.get(id);
        const previous = existing.get(id);
        const prior = previous?.data;
        // 当前独立视图的根没有父框。内嵌节点只需加上直属父框的内容留白。
        const parent = boxes.get(module.parentId)?.childArea;
        let position = positions.get(id)!;
        let extent: ContractNodeType["extent"];
        let parentId: string | undefined;
        if (parent) {
            parentId = encodeURIComponent(module.parentId);
            position = {
                x: position.x + parent.origin.x,
                y: position.y + parent.origin.y,
            };
            // 左上限位取决于父框标题和端口宽度，切层时不能带入原父框的约束。
            const limit = previous?.extent;
            const { x, y } = parent.inset;
            if (Array.isArray(limit) && limit[0][0] === x && limit[0][1] === y) {
                extent = limit;
            } else {
                extent = [
                    [x, y],
                    [Infinity, Infinity],
                ];
            }
        }
        if (previous?.dragging || previous?.resizing) position = previous.position;
        // 位置和外框尺寸可以单独变化。保持其他模块的 data 引用，避免重绘正文和端口。
        const area = size.childArea;
        const reuse = prior?.module === module &&
            prior.types === types &&
            prior.boundary === boundary &&
            prior.onEnter === onEnter &&
            prior.onResizeEnd === onResizeEnd &&
            prior.childArea?.height === area?.height &&
            samePosition(prior.childArea?.origin, area?.origin) &&
            samePosition(prior.childArea?.inset, area?.inset) &&
            samePosition(prior.origin, parent?.origin);
        if (
            reuse && previous &&
            previous.width === size.width && previous.height === size.height &&
            previous.parentId === parentId && previous.extent === extent &&
            samePosition(previous.position, position)
        ) return previous;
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
            selectable: !boundary,
            draggable: !boundary,
            deletable: !boundary,
            data: reuse ? prior : {
                module,
                types,
                minimum: size.minimum,
                boundary,
                childArea: area,
                origin: parent?.origin,
                resizable: prior?.resizable,
                onEnter,
                onResizeEnd,
            },
        };
    });
}

// 单选普通模块时才显示拉伸手柄。保留其余节点及测量数据，不触发布局计算。
export function selectNodes(
    nodes: ContractNodeType[],
    selected: string[],
) {
    const ids = new Set(selected);
    let next = nodes;
    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        const { data } = node;
        const active = ids.has(data.module.id);
        const resizable = active && ids.size === 1 && !data.boundary && !data.module.subgraph;
        const sameHandle = Boolean(data.resizable) === resizable;
        if (Boolean(node.selected) === active && sameHandle) continue;
        if (next === nodes) next = nodes.slice();
        next[i] = {
            ...node,
            selected: active,
            data: sameHandle ? data : { ...data, resizable },
        };
    }
    return next;
}

// 默认曲线保留独立的可选中区域，类型不一致的旧连线额外标出原因。
export function buildEdges(
    connections: Diagram["connections"],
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
        connections,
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
