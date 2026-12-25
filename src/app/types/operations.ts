// 类型只保存包含关系。卡片位置、展开路径和选区都不属于文档。
import { DiagramData, type DataType, type Module } from "../share/document";
import { newId } from "../share/document/id";

export function typeUsage(modules: Module[]) {
    const counts = new Map<string, number>();
    for (const module of modules) {
        for (const ports of [module.inputs, module.outputs]) {
            for (const { typeId } of ports) {
                counts.set(typeId, (counts.get(typeId) ?? 0) + 1);
            }
        }
    }
    return counts;
}

// 在当前查看的层级创建，进入空类型后也可以添加第一个子类型。
export function addType(name: string, parentId = "") {
    let id = "";
    DiagramData.update((doc) => {
        const used = new Set(doc.types.map((item) => item.id));
        if (parentId && !used.has(parentId)) return doc;
        id = newId(used);
        const type: DataType = { id, parentId, name, color: "", extensions: {} };
        return { ...doc, types: [...doc.types, type] };
    });
    return id;
}

export function replaceType(type: DataType, textValue?: string) {
    DiagramData.update((doc) => {
        const i = doc.types.findIndex((item) => item.id === type.id);
        const current = doc.types[i];
        if (!current || current.parentId !== type.parentId) return doc;
        const { name, color, extensions } = type;
        if (current.name === name && current.color === color && current.extensions === extensions) {
            return doc;
        }
        const types = doc.types.slice();
        types[i] = { ...current, name, color, extensions };
        return { ...doc, types };
    }, textValue);
}

// 在写入时复查依赖。即使菜单显示后文档发生变化，也不会留下悬空的父类型或端口引用。
export function deleteType(id: string) {
    DiagramData.update((doc) => {
        if (doc.types.some((type) => type.parentId === id) || typeUsage(doc.modules).has(id)) {
            return doc;
        }
        const types = doc.types.filter((type) => type.id !== id);
        return types.length === doc.types.length ? doc : { ...doc, types };
    });
}
