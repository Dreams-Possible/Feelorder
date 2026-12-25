// 一个选区只包含模块集合或一条连线。工具栏、属性窗口和画布高亮共用这个来源。
import {
    useState,
    useCallback,
    useRef,
} from "react";
import type { NodeSelectionChange } from "@xyflow/react";

import type { indexModules } from "../hierarchy";
import { useTreeSelection } from "../treeSelection";

interface Selection {
    modules: string[];
    edge: string | null;
    reveal?: boolean;
    portId?: string;
}

// 单击、框选和侧栏定位共用同一份选区。
export function useSelection(fileId: number, index: ReturnType<typeof indexModules>) {
    const [
        selection,
        setSelection,
    ] = useState<Selection>({
        modules: [],
        edge: null,
    });
    useTreeSelection(fileId, index, selection);
    const boxSelecting = useRef(false);
    const selectModules = useCallback(
        (modules: string[], reveal = true, portId?: string) => {
            setSelection({
                modules,
                edge: null,
                reveal,
                portId,
            });
        },
        [],
    );
    const selectEdge = useCallback(
        (edge: string) => {
            setSelection({
                modules: [],
                edge,
            });
        },
        [],
    );
    // 框选按批处理，避免每次经过一个模块都复制整份选区。
    const changeSelection = useCallback(
        (changes: NodeSelectionChange[]) => {
            // 框选过程中可能短暂只有一个模块，此时只更新高亮。
            const reveal = !boxSelecting.current && changes.some((change) => change.selected);
            setSelection(function apply(previous) {
                const next = new Set(previous.modules);
                for (const change of changes) {
                    if (change.selected) next.add(change.id);
                    else next.delete(change.id);
                }
                return {
                    modules: Array.from(next),
                    edge: null,
                    reveal,
                };
            });
        },
        [],
    );
    return {
        setBoxSelecting(active: boolean) {
            boxSelecting.current = active;
        },
        // 已选中的节点再次单击时，React Flow 不会重新发送选区变化。
        revealModule(id: string) {
            setSelection((previous) => {
                if (previous.modules.length !== 1 || previous.modules[0] !== id) return previous;
                return { ...previous, portId: undefined, reveal: true };
            });
        },
        portId: selection.portId,
        modules: selection.modules,
        edge: selection.edge,
        selectModules,
        selectEdge,
        changeSelection,
    };
}
