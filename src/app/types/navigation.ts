// 画布用“根类型 ID/成员下标/…”区分同一声明的不同展开位置。路径只属于当前视图。
import { useSyncExternalStore } from "react";
import { DiagramData, type DataType } from "../share/document";

interface Step {
    id: string;
    from: string;
}

interface View {
    path: Step[];
    selected: string;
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

export function selectType(selected: string) {
    if (view.selected !== selected) publish({ ...view, selected });
}

// 从侧栏、端口和搜索进入总览定位。添加成员时留在当前类型内。
export function revealType(id: string, inScope = false) {
    publish({ path: inScope ? view.path : [], selected: id, reveal: { id } });
}

export function enterType(id: string, from: string) {
    if (view.path[view.path.length - 1]?.id === id) return;
    publish({ path: [...view.path, { id, from }], selected: id, reveal: { id: "" } });
}

// 无唯一父级。按实际进入路径返回，并选中当时双击的那张卡片。
export function returnTo(depth: number) {
    const selected = view.path[depth]?.from ?? "";
    publish({ path: view.path.slice(0, depth), selected, reveal: { id: selected } });
}

// 增删或撤销会改变后续成员的下标。按不可变对象的身份找回原声明，不能误选同名的邻项。
function remap(
    key: string,
    before: Map<string, DataType>,
    after: Map<string, DataType>,
) {
    const [root, ...steps] = key.split("/");
    if (!after.has(root)) return;
    let id = root;
    let path = root;
    for (const [level, step] of steps.entries()) {
        const old = before.get(id)?.members;
        const next = after.get(id)?.members;
        const slot = Number(step);
        if (!old?.[slot] || !next) return;
        const index = old.length === next.length ? slot : next.indexOf(old[slot]);
        if (index < 0) return;
        path += "/" + index;
        id = next[index].id;
        if (id !== old[slot].id && level < steps.length - 1) return;
    }
    return { key: path, id };
}

let file = DiagramData.read();
DiagramData.subscribe(() => {
    const previous = file;
    file = DiagramData.read();
    if (previous?.id !== file?.id) {
        publish({ path: [], selected: "" });
        return;
    }
    if (!file || !previous || file.data.types === previous.data.types || (!view.path.length && !view.selected)) return;
    const before = new Map(previous.data.types.map((item) => [item.id, item]));
    const after = new Map(file.data.types.map((item) => [item.id, item]));
    const path: Step[] = [];
    for (const step of view.path) {
        const target = remap(step.from, before, after);
        if (target?.id !== step.id) break;
        path.push({ id: step.id, from: target.key });
    }
    const lostScope = path.length !== view.path.length;
    const selected = lostScope ? "" : remap(view.selected, before, after)?.key ?? "";
    if (lostScope || selected !== view.selected || path.some((step, i) => step.from !== view.path[i].from)) {
        publish({ path, selected, reveal: lostScope ? { id: "" } : undefined });
    }
});
