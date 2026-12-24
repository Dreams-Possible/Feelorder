// 画布向侧栏单向发布选区。树只读取模块编号，不触发侧栏到画布的定位请求。
import { useEffectEvent, useLayoutEffect, useSyncExternalStore } from "react";

import { scopeTrail, type indexModules } from "./hierarchy";

interface RowState {
    selected: boolean;
    reveal: boolean;
}

// 普通高亮沿用固定快照，框选时只有状态改变的行需要更新。
const idle = { selected: false, reveal: false };
const highlighted = { selected: true, reveal: false };
let current: { fileId: number; rows: Map<string, RowState> } | undefined;
const listeners = new Set<() => void>();

function publish(next?: typeof current) {
    current = next;
    for (const notify of listeners) notify();
}

function subscribe(notify: () => void) {
    listeners.add(notify);
    return () => {
        listeners.delete(notify);
    };
}

// 仅在选区变化时沿父链定位。编辑名称、移动或缩放时保留用户手动折叠的分支。
export function useTreeSelection(
    fileId: number,
    index: ReturnType<typeof indexModules>,
    selection: { modules: string[]; reveal?: boolean },
) {
    const revealPath = useEffectEvent((rows: Map<string, RowState>, id: string) => {
        const module = index.byId.get(id);
        if (!module) return;
        // 每次单击都发出新的定位请求，即使用户刚把当前选中项的父级折叠。
        const expand = { selected: false, reveal: true };
        rows.set("", expand);
        for (const parent of scopeTrail(index, module.parentId)) rows.set(parent.id, expand);
        rows.set(id, { selected: true, reveal: true });
    });

    useLayoutEffect(() => {
        const rows = new Map<string, RowState>();
        if (selection.reveal && selection.modules.length === 1) {
            revealPath(rows, selection.modules[0]);
        } else {
            for (const id of selection.modules) rows.set(id, highlighted);
        }
        publish({ fileId, rows });
    }, [fileId, selection]);

    // 切换编辑器标签时画布仍挂载，关闭画布或切换文件时才清除高亮。
    useLayoutEffect(() => () => {
        if (current?.fileId === fileId) publish();
    }, [fileId]);
}

// 只让高亮改变的行以及本次定位路径上的分支更新。
export function useTreeRow(fileId: number, id: string) {
    return useSyncExternalStore(subscribe, () => {
        if (current?.fileId !== fileId) return idle;
        return current.rows.get(id) ?? idle;
    });
}
