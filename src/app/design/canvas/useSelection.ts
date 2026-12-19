// 一个选区只包含模块集合或一条连线。工具栏、属性窗口和画布高亮共用这个来源。
import {
    useState,
    useCallback,
} from "react";
import type { NodeSelectionChange } from "@xyflow/react";

interface Selection {
    modules: string[];
    edge: string | null;
}

// 单击、框选和侧栏定位共用同一份选区。
export function useSelection() {
    const [
        selection,
        setSelection,
    ] = useState<Selection>({
        modules: [],
        edge: null,
    });
    const selectModules = useCallback(
        (modules: string[]) => {
            setSelection({
                modules,
                edge: null,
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
            setSelection(function apply(previous) {
                const next = new Set(previous.modules);
                for (const change of changes) {
                    if (change.selected) next.add(change.id);
                    else next.delete(change.id);
                }
                return {
                    modules: Array.from(next),
                    edge: null,
                };
            });
        },
        [],
    );
    return {
        modules: selection.modules,
        edge: selection.edge,
        selectModules,
        selectEdge,
        changeSelection,
    };
}
