// 活动栏和编辑器的生命周期独立。只在当前文件内共享选区和定位请求。
import { useSyncExternalStore } from "react";
import { DiagramData } from "../share/document";
import { typePath, type TypeIndex } from "./hierarchy";

interface View {
    path: string[];
    selected: string;
    // 主动定位与普通选中分开，避免每次改名、拖动画布时自动居中。
    reveal?: { id: string };
}

let view: View = { path: [], selected: "" };
const listeners = new Set<() => void>();

function publish(next: View) {
    view = next;
    for (const notify of listeners) notify();
}

function subscribe(notify: () => void) {
    listeners.add(notify);
    return () => listeners.delete(notify);
}

export function useTypeView() {
    return useSyncExternalStore(subscribe, () => view);
}

export function enterType(index: TypeIndex, id: string, selected = id) {
    publish({ path: typePath(index, id), selected, reveal: { id: "" } });
}

// 从树中选到当前层级以外的类型时回到总览定位。画布单击只改变选区。
export function selectType(id: string) {
    publish({ ...view, selected: id });
}

export function revealType(id: string, index?: TypeIndex) {
    const scope = view.path[view.path.length - 1];
    const outside = index && scope && !typePath(index, id).includes(scope);
    publish({
        path: outside ? [] : view.path,
        selected: id,
        reveal: { id },
    });
}

// 删除、撤销或切换文件后不能继续操作已经不存在的对象。
let file = DiagramData.read();
DiagramData.subscribe(() => {
    const previous = file;
    file = DiagramData.read();
    if (previous?.id !== file?.id) {
        publish({ path: [], selected: "" });
    } else if (file && (view.path.length || view.selected) && previous?.data.types !== file.data.types) {
        const ids = new Set(file.data.types.map((type) => type.id));
        const path = view.path.filter((id) => ids.has(id));
        const selected = ids.has(view.selected) ? view.selected : "";
        if (path.length !== view.path.length || selected !== view.selected) {
            publish({ path, selected, reveal: { id: "" } });
        }
    }
});
