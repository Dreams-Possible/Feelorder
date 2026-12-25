import type { Module } from "../share/document";
import { groupChildren, indexHierarchy, pathTo } from "../share/hierarchy";

export const groupModules = groupChildren<Module>;
export const indexModules = indexHierarchy<Module>;
export const scopeTrail = pathTo<Module>;

// 复制和删除都包含选中的模块及其全部后代。遍历 Set 时新增的子模块也会被访问。
export function descendants(modules: Module[], ids: string[]) {
    const children = groupModules(modules);
    const included = new Set(ids);
    for (const id of included) {
        if (!id) continue;
        for (const child of children.get(id) ?? []) included.add(child.id);
    }
    return included;
}
