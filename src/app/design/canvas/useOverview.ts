// 概览保留各层模块，根据父子关系区分组名和普通模块名称。
import { useMemo } from "react";
import { useStore } from "@xyflow/react";

import type { ContractNodeType } from "./ContractNode";

// 缩放只影响文字与边框，节点列表仅在进入概览或图数据变化时重新计算。
export function useOverview(
    nodes: ContractNodeType[],
    enabled: boolean,
) {
    const zoom = useStore((state) => {
        if (enabled) return state.transform[2];
        return 0;
    });

    const overviewNodes = useMemo(
        function prepareOverview() {
            if (!enabled) return nodes;

            // 有子模块的父框将名称放在上方，避免遮挡内部模块。
            const parents = new Set<string>();
            for (const node of nodes) {
                if (node.parentId) parents.add(node.parentId);
            }

            // 独立进入子图时只隐藏没有端口的临时端子，普通模块始终保留。
            function displayNode(node: ContractNodeType) {
                const module = node.data.module;
                if (
                    node.data.boundary &&
                    module.inputs.length === 0 &&
                    module.outputs.length === 0
                ) {
                    return {
                        ...node,
                        hidden: true,
                    };
                }

                if (!parents.has(node.id)) return node;
                let className = "overview-parent";
                if (!node.parentId) className += " overview-root";
                return {
                    ...node,
                    className,
                };
            }

            return nodes.map(displayNode);
        },
        [
            enabled,
            nodes,
        ],
    );
    return {
        nodes: overviewNodes,
        zoom,
    };
}
