// 将文档中平铺的模块按所属子图分组，不改变文件中的排列顺序。
import type { Module } from "../share/document";

// 空字符串对应根图，其他键对应封装模块的编号。
export function groupModules(modules: Module[]) {
    const groups = new Map<
        string,
        Module[]
    >();
    for (const module of modules) {
        let children = groups.get(module.parentId);
        if (!children) {
            children = [];
            groups.set(
                module.parentId,
                children,
            );
        }
        children.push(module);
    }
    return groups;
}

// 模块名称、父链和直属子模块都按同一份文档查找。
export function indexModules(modules: Module[]) {
    const byId = new Map(
        modules.map((module) => {
            return [
                module.id,
                module,
            ];
        }),
    );
    return {
        byId,
        children: groupModules(modules),
    };
}

// 导航只沿当前父链查索引，工作量与层级深度相关。
export function scopeTrail(
    index: ReturnType<typeof indexModules>,
    scopeId: string,
): Module[] {
    const trail: Module[] = [],
        seen = new Set<string>();
    for (let id = scopeId; id;) {
        const module = index.byId.get(id);
        if (!module || seen.has(id)) break;
        seen.add(id);
        trail.push(module);
        id = module.parentId;
    }
    return trail.reverse();
}
