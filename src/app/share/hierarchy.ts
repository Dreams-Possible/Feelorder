// 模块和类型都平铺存储。只按各自的 parentId 建索引，不要求父项先出现。
interface Entry {
    id: string;
    parentId: string;
}

// 同级保持文档中的排列顺序，空字符串对应顶层。
export function groupChildren<T extends Entry>(items: T[]) {
    const children = new Map<string, T[]>();
    for (const item of items) {
        const siblings = children.get(item.parentId);
        if (siblings) siblings.push(item);
        else children.set(item.parentId, [item]);
    }
    return children;
}

export function indexHierarchy<T extends Entry>(items: T[]) {
    return {
        byId: new Map(items.map((item) => [item.id, item])),
        children: groupChildren(items),
    };
}

// 从当前项向上查找，再按从顶层到当前项的顺序交给侧栏和面包屑。
export function pathTo<T extends Entry>(index: { byId: ReadonlyMap<string, T> }, id: string) {
    const path: T[] = [];
    const seen = new Set<string>();
    while (id && !seen.has(id)) {
        const item = index.byId.get(id);
        if (!item) break;
        seen.add(id);
        path.push(item);
        id = item.parentId;
    }
    return path.reverse();
}
