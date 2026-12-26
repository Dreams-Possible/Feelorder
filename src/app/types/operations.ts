// 类型定义和内部成员共用文档历史。只改动本次编辑涉及的对象，保留未识别字段。
import { DiagramData, type DataType, type Module, type TypeMember } from "../share/document";
import { newId } from "../share/document/id";
import { allowedTypes, indexTypes } from "./hierarchy";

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

export function addType(name: string) {
    let id = "";
    DiagramData.update((doc) => {
        id = newId(new Set(doc.types.map((item) => item.id)));
        const type: DataType = { id, name, comment: "", color: "", members: [], extensions: {} };
        return { ...doc, types: [...doc.types, type] };
    });
    return id;
}

// 每次写入都在最新快照中定位定义，目标已被删除或内容未变时不产生历史。
function updateType(
    id: string,
    change: (current: DataType, types: DataType[]) => DataType,
    textValue?: string,
) {
    DiagramData.update((doc) => {
        const i = doc.types.findIndex((type) => type.id === id);
        if (i < 0) return doc;
        const current = doc.types[i];
        const next = change(current, doc.types);
        if (next === current) return doc;
        const types = doc.types.slice();
        types[i] = next;
        return { ...doc, types };
    }, textValue);
}

export function replaceType(type: DataType, textValue?: string) {
    updateType(type.id, (current) => {
        const { name, comment, color, extensions } = type;
        if (current.name === name && current.comment === comment &&
            current.color === color && current.extensions === extensions) return current;
        return { ...current, name, comment, color, extensions };
    }, textValue);
}

// 删除定义会解除它对成员的引用。若其他类型或端口仍指向它，则禁止删除。
export function deleteType(id: string) {
    DiagramData.update((doc) => {
        if (doc.types.some((type) => type.members.some((member) => member.id === id)) ||
            typeUsage(doc.modules).has(id)) return doc;
        const types = doc.types.filter((type) => type.id !== id);
        return types.length === doc.types.length ? doc : { ...doc, types };
    });
}

// 选项显示后文档可能发生变化，提交时沿用同一套候选规则再次检查。
function canReference(types: DataType[], ownerId: string, typeId: string) {
    return allowedTypes(indexTypes(types), ownerId).some((type) => type.id === typeId);
}

export function addMember(ownerId: string, typeId: string): number | undefined {
    let index: number | undefined;
    updateType(ownerId, (owner, types) => {
        if (!canReference(types, ownerId, typeId)) return owner;
        index = owner.members.length;
        const member = { id: typeId, name: "", comment: "" };
        return { ...owner, members: [...owner.members, member] };
    });
    return index;
}

// 同一类型可引用多次，修改别名和注释时仅替换指定位置，不必重新遍历引用关系。
export function replaceMember(ownerId: string, index: number, member: TypeMember, textValue?: string) {
    updateType(ownerId, (owner, types) => {
        const current = owner.members[index];
        if (!current) return owner;
        const { id, name, comment } = member;
        if (current.id === id && current.name === name && current.comment === comment) return owner;
        if (current.id !== id && !canReference(types, ownerId, id)) return owner;
        const members = owner.members.slice();
        members[index] = { ...current, id, name, comment };
        return { ...owner, members };
    }, textValue);
}

export function deleteMember(ownerId: string, index: number) {
    updateType(ownerId, (owner) => {
        if (!owner.members[index]) return owner;
        const members = owner.members.slice();
        members.splice(index, 1);
        return { ...owner, members };
    });
}
