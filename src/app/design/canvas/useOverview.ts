// 概览按父框整组收起或展开子模块，文档和画布的原始布局保持不变。
import { useMemo } from "react";
import {
    useStore,
    type Edge,
} from "@xyflow/react";

import { geometry } from "../geometry";

import type { ContractNodeType } from "./ContractNode";

// 计算单个模块能放下名称的最小倍率。未测量时使用布局尺寸，尺寸未知则保持展开。
function readableZoom(node: ContractNodeType): number {
    const width = node.measured?.width ?? node.width;
    const height = node.measured?.height ?? node.height;
    if (!width || !height) return 0;
    return Math.max(
        geometry.canvas.minChildWidth / width,
        geometry.canvas.minChildHeight / height,
    );
}

// 为每个父框计算唯一的展开倍率。任意一个子模块仍可读，整组就都保留。
function groupZooms(
    nodes: ContractNodeType[],
    edges: Edge[],
) {
    const selectedEndpoints = new Set<string>();
    for (const edge of edges) {
        if (!edge.selected) continue;
        selectedEndpoints.add(edge.source);
        selectedEndpoints.add(edge.target);
    }

    const limits = new Map<string, number>();
    // 画布先排列父节点。倒序向上保留可读的后代和正在操作的分支。
    for (let i = nodes.length - 1; i >= 0; i--) {
        const node = nodes[i];
        if (!node.parentId) continue;
        let limit = readableZoom(node);
        if (node.selected || node.dragging || node.resizing || selectedEndpoints.has(node.id)) {
            limit = 0;
        }
        const parentLimit = Math.min(
            geometry.canvas.groupZoom,
            limits.get(node.parentId) ?? Infinity,
            limits.get(node.id) ?? Infinity,
            limit,
        );
        limits.set(
            node.parentId,
            parentLimit,
        );
    }
    return limits;
}

// 同一展开倍率区间内只更新字号与边框，不重复创建节点和连线。
export function useOverview(
    nodes: ContractNodeType[],
    edges: Edge[],
    enabled: boolean,
) {
    const zoom = useStore((state) => {
        if (enabled) return state.transform[2];
        return 0;
    });
    const limits = useMemo(
        function prepareGroups() {
            if (!enabled) return;
            return groupZooms(
                nodes,
                edges,
            );
        },
        [
            enabled,
            nodes,
            edges,
        ],
    );

    // 只在跨过某个父框的展开倍率时切换概览层级。
    let level = geometry.canvas.groupZoom;
    if (limits && zoom < level) {
        level = 0;
        for (const limit of limits.values()) {
            if (limit <= zoom && limit > level) level = limit;
        }
    }

    const graph = useMemo(
        function prepareOverview() {
            if (!limits) {
                return {
                    nodes,
                    edges,
                };
            }
            const hidden = new Set<string>();
            const expanded = new Set<string>();
            for (const [parentId, limit] of limits) {
                if (level >= limit) expanded.add(parentId);
            }

            // 只看所属父框的统一阈值，兄弟模块不再按各自尺寸单独消失。
            function displayNode(node: ContractNodeType) {
                const module = node.data.module;
                const emptyBoundary = node.data.boundary &&
                    module.inputs.length === 0 &&
                    module.outputs.length === 0;
                if (emptyBoundary || (node.parentId && !expanded.has(node.parentId))) {
                    hidden.add(node.id);
                    return {
                        ...node,
                        hidden: true,
                    };
                }

                // 收起时用父框居中显示组名，展开时将组名移到上方，避免遮挡内部模块。
                if (!expanded.has(node.id)) return node;
                let className = "overview-parent";
                if (!node.parentId) className += " overview-root";
                return {
                    ...node,
                    className,
                };
            }

            const overviewNodes = nodes.map(displayNode);

            // 只收起端点已归并的连线，保留父框对外的连接。
            function visibleEdge(edge: Edge) {
                return !hidden.has(edge.source) && !hidden.has(edge.target);
            }
            return {
                nodes: overviewNodes,
                edges: edges.filter(visibleEdge),
            };
        },
        [
            limits,
            level,
            nodes,
            edges,
        ],
    );
    return {
        nodes: graph.nodes,
        edges: graph.edges,
        zoom,
    };
}
