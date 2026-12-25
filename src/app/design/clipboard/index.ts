// 画布剪贴板只保存当前文档的模块快照，不接管系统剪贴板和文本输入。
import type { Dimensions, Rect, XYPosition } from "@xyflow/react";

import { WorkError } from "../../../framework/work";
import { DiagramData, type Diagram } from "../../share/document";
import { newId } from "../operations/create";
import { deleteModules, insertModules } from "../operations/edit";
import { descendants } from "../hierarchy";

interface ClipboardData {
    fileId: number;
    size: Dimensions;
    data: Pick<Diagram, "modules" | "connections" | "layout">;
}

let clipboard: ClipboardData | undefined;

// 关闭画布标签仍可继续粘贴，只有实际关闭或更换文档才释放快照。
DiagramData.subscribe(function clearOnFileChange() {
    if (clipboard && DiagramData.read()?.id !== clipboard.fileId) clipboard = undefined;
});

type BoundsOf = (id: string) => Rect | undefined;

// 只对选区最外层的模块取画布坐标，后代沿用各自层级的坐标，归并隐藏也不丢失。
function captureModules(
    selected: string[],
    boundsOf: BoundsOf,
): ClipboardData | undefined {
    const file = DiagramData.read();
    if (!file || !selected.length) return;
    const doc = file.data;
    const included = descendants(doc.modules, selected);
    const modules = doc.modules.filter((item) => included.has(item.id));
    // 选区中存在已失效的编号时，不能只剪走其中一部分。
    if (modules.length !== included.size) return;
    const roots = new Map<string, Rect>();
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const module of modules) {
        if (included.has(module.parentId)) continue;
        const box = boundsOf(module.id);
        if (!box || !box.width || !box.height) return;
        roots.set(module.id, box);
        left = Math.min(left, box.x);
        top = Math.min(top, box.y);
        right = Math.max(right, box.x + box.width);
        bottom = Math.max(bottom, box.y + box.height);
    }
    if (!roots.size) return;

    // 组内位置相对于包围框左上角，粘贴到另一层时无需保留原父框的显示偏移。
    const layout = doc.layout.filter((item) => included.has(item.moduleId)).map((item) => {
        const root = roots.get(item.moduleId);
        if (!root) return item;
        return {
            ...item,
            position: { ...item.position, x: root.x - left, y: root.y - top },
        };
    });
    // 只保留被复制父模块所拥有的连线，包括接口转接和直通线。
    const connections = doc.connections.filter((link) => included.has(link.scopeId));
    return {
        fileId: file.id,
        size: { width: right - left, height: bottom - top },
        data: { modules, connections, layout },
    };
}

// 没有可复制的模块时保留上一次的内容。
export function copyModules(selected: string[], boundsOf: BoundsOf) {
    const next = captureModules(selected, boundsOf);
    if (next) clipboard = next;
}

// 剪切只针对模块。删除原分支时断开外部接线，成功后再替换剪贴板。
export function cutModules(selected: string[], boundsOf: BoundsOf): boolean {
    const next = captureModules(selected, boundsOf);
    if (!next) return false;
    try {
        deleteModules(selected);
    } catch (error) {
        if (error instanceof WorkError && error.code === "busy") return false;
        throw error;
    }
    clipboard = next;
    return true;
}

// 复制时保留不可变文档中的原始版本，每次粘贴只克隆选中的部分，整组提交一次。
export function pasteModules(
    scope: string,
    place: (size: Dimensions) => XYPosition,
): string[] {
    const file = DiagramData.read();
    if (!clipboard || file?.id !== clipboard.fileId) return [];
    const moduleIds = new Set(file.data.modules.map((item) => item.id));
    if (scope && !moduleIds.has(scope)) return [];

    // 原模块删除或撤销后，端口引用的类型也可能已被移除。
    const types = new Set(file.data.types.map((type) => type.id));
    for (const module of clipboard.data.modules) {
        for (const ports of [module.inputs, module.outputs]) {
            if (ports.some((port) => !types.has(port.typeId))) return [];
        }
    }

    const position = place(clipboard.size);
    const copy = structuredClone(clipboard.data);
    const ids = new Map<string, string>();
    for (const module of copy.modules) {
        const id = newId(moduleIds);
        moduleIds.add(id);
        ids.set(module.id, id);
    }
    const roots = new Set<string>();
    for (const module of copy.modules) {
        const parent = ids.get(module.parentId);
        module.id = ids.get(module.id)!;
        module.parentId = parent ?? scope;
        if (!parent) roots.add(module.id);
    }
    for (const item of copy.layout) {
        item.moduleId = ids.get(item.moduleId)!;
        if (roots.has(item.moduleId)) {
            item.position.x += position.x;
            item.position.y += position.y;
        }
    }
    // 端口编号只在各自的模块内唯一，端点跟随新的模块编号即可。
    const linkIds = new Set(file.data.connections.map((link) => link.id));
    for (const link of copy.connections) {
        link.id = newId(linkIds);
        linkIds.add(link.id);
        link.scopeId = ids.get(link.scopeId)!;
        link.from = { ...link.from, moduleId: ids.get(link.from.moduleId)! };
        link.to = { ...link.to, moduleId: ids.get(link.to.moduleId)! };
    }
    // 文件操作锁会拒绝写入，保持当前选区和视口，待用户再次粘贴。
    try {
        insertModules(copy);
    } catch (error) {
        if (error instanceof WorkError && error.code === "busy") return [];
        throw error;
    }
    return Array.from(roots);
}
