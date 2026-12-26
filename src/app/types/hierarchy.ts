// 一个类型可被多次引用。索引以定义为单位，引用次数按成员声明逐条统计。
import type { DataType } from "../share/document";

export function indexTypes(types: DataType[]) {
    const byId = new Map(types.map((type) => [type.id, type]));
    const owners = new Map<string, DataType[]>();
    const memberUsage = new Map<string, number>();
    const pending = new Map<string, number>();
    const bottomUp: DataType[] = [];

    for (const type of types) {
        if (!type.members.length) bottomUp.push(type);
        else pending.set(type.id, type.members.length);
        for (const { id } of type.members) {
            const references = owners.get(id) ?? [];
            references.push(type);
            owners.set(id, references);
            memberUsage.set(id, references.length);
        }
    }

    // 文档已通过无环检查。每处理一条引用扣减一次，所有成员就绪后再计算所属类型。
    for (const type of bottomUp) {
        for (const owner of owners.get(type.id) ?? []) {
            const remaining = pending.get(owner.id)! - 1;
            pending.set(owner.id, remaining);
            if (remaining === 0) bottomUp.push(owner);
        }
    }
    return { byId, owners, memberUsage, bottomUp };
}

export type TypeIndex = ReturnType<typeof indexTypes>;

// 从所属类型逆向查找，排除自身和所有直接或间接引用它的类型。其余候选保持文档顺序。
export function allowedTypes(index: TypeIndex, ownerId: string): DataType[] {
    if (!index.byId.has(ownerId)) return [];
    const blocked = new Set([ownerId]);
    for (const id of blocked) {
        for (const owner of index.owners.get(id) ?? []) blocked.add(owner.id);
    }
    return Array.from(index.byId.values()).filter((type) => !blocked.has(type.id));
}
