// 远景按每个模块在屏幕上的大小决定展示层级，完整布局仍由编辑画布维护。
import { useMemo } from "react";
import {
    useStore,
    type Edge,
} from "@xyflow/react";

import { geometry } from "../geometry";

import type { ContractNodeType } from "./ContractNode";

// 子模块宽高都足够放下名称时才独立显示。首次测量前使用预估尺寸。
function readableZoom(node: ContractNodeType) {
    const width = node.measured?.width ?? node.width ?? 0;
    const height = node.measured?.height ?? node.height ?? 0;
    return Math.max(
        geometry.canvas.minChildWidth / width,
        geometry.canvas.minChildHeight / height,
    );
}

// 保留选中项和它的父链，避免缩小后删除键仍作用于不可见对象。
function visibleSelection(
    nodes: ContractNodeType[],
    edges: Edge[],
) {
    const keep = new Set<string>();
    for (const edge of edges) {
        if (edge.selected) {
            keep.add(edge.source);
            keep.add(edge.target);
        }
    }
    // 节点按父级在前的顺序排列，逆序向上保留所有祖先。
    for (let i = nodes.length - 1; i >= 0; i--) {
        const node = nodes[i];
        if (!node.selected && !node.dragging && !keep.has(node.id)) continue;
        keep.add(node.id);
        if (node.parentId) keep.add(node.parentId);
    }
    return keep;
}

// 在同一次缩放中，只有跨过模块的可读尺寸时才需要切换可见集合。
export function useOverview(
    nodes: ContractNodeType[],
    edges: Edge[],
    enabled: boolean,
) {
    const zoom = useStore((state) => {
        if (enabled) return state.transform[2];
        return 0;
    });
    // 普通概览保留全部子模块。进入远景后才按尺寸逐级隐藏。
    let threshold = Infinity;
    if (enabled && zoom < geometry.canvas.childZoom) {
        threshold = 0;
        for (const node of nodes) {
            if (!node.parentId) continue;
            const limit = readableZoom(node);
            if (limit <= zoom && limit > threshold) threshold = limit;
        }
    }
    const graph = useMemo(
        () => {
            if (!enabled) return {
                nodes,
                edges,
            };
            const keep = visibleSelection(
                nodes,
                edges,
            );
            const hidden = new Set<string>();
            const parents = new Set<string>();
            // 顶层始终保留。父模块被隐藏后，整条分支都交给可见的祖先表示。
            for (const node of nodes) {
                // 没有实际端口的临时端子在全景中没有接线信息。
                if (
                    node.data.boundary &&
                    !node.data.module.inputs.length &&
                    !node.data.module.outputs.length
                ) {
                    hidden.add(node.id);
                    continue;
                }
                if (!node.parentId) continue;
                if (
                    hidden.has(node.parentId) ||
                    (!keep.has(node.id) && readableZoom(node) > threshold)
                ) {
                    hidden.add(node.id);
                } else {
                    parents.add(node.parentId);
                }
            }
            return {
                nodes: nodes.map((node) => {
                    if (hidden.has(node.id)) return {
                        ...node,
                        hidden: true,
                    };
                    if (parents.has(node.id)) {
                        let className = "overview-parent";
                        if (!node.parentId) className += " overview-root";
                        return {
                            ...node,
                            className,
                        };
                    }
                    return node;
                }),
                // 不跨层合并连线。只展示两端仍可见的原始连接。
                edges: edges.filter((edge) => {
                    return !hidden.has(edge.source) && !hidden.has(edge.target);
                }),
            };
        },
        [
            enabled,
            threshold,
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
