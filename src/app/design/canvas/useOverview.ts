// 概览按父框整组收起或展开子模块，文档和画布的原始布局保持不变。
import { useMemo } from "react";
import type { Edge } from "@xyflow/react";

import { geometry } from "../geometry";

import type { ContractNodeType } from "./ContractNode";

// 计算子模块阻止整组归并的最低倍率，独立于名称显隐。尺寸未知时保持展开。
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
        if (node.selected || node.dragging || selectedEndpoints.has(node.id)) {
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
    zoom: number,
) {
    // 标题与概览模式共用父框标记，只有概览模式需要隐藏空端子。
    const compact = zoom < geometry.canvas.fullZoom;
    const overview = zoom < geometry.canvas.titleZoom;
    const limits = useMemo(
        function prepareGroups() {
            if (!compact) return;
            return groupZooms(
                nodes,
                edges,
            );
        },
        [
            compact,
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

    return useMemo(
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
                const emptyBoundary = overview && node.data.boundary &&
                    module.inputs.length === 0 &&
                    module.outputs.length === 0;
                if (emptyBoundary || (node.parentId && !expanded.has(node.parentId))) {
                    hidden.add(node.id);
                    return {
                        ...node,
                        hidden: true,
                    };
                }

                // 只有直通线的模块没有子项归并阈值，名称同样外置，避免遮挡内侧接线。
                const collapsed = limits?.has(node.id) && !expanded.has(node.id);
                if (!node.data.childArea || collapsed) return node;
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
            overview,
            nodes,
            edges,
        ],
    );
}
