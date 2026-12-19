// 工具栏、属性窗口和画布的删除键共用模块与连接命令。
import type { useSelection } from "./canvas/useSelection";
import {
    deleteConnections,
    deleteModules,
    groupModulesInScope,
    ungroupModule,
} from "./operations/edit";

import type { indexModules } from "./hierarchy";
import { useDesignText } from "./messages";

// 让画布、工具栏和属性窗口对同一选区执行相同的编辑操作。
export function useCommands(
    scope: string,
    index: ReturnType<typeof indexModules>,
    selection: ReturnType<typeof useSelection>,
    enter: (id: string) => void,
) {
    const text = useDesignText();
    const {
        modules,
        edge,
        selectModules,
    } = selection;
    // 从接口页删除整个子图时，先回到父图。
    function remove(ids: string[]) {
        if (!ids.length) return;
        if (ids.includes(scope)) enter(index.byId.get(scope)?.parentId ?? "");
        deleteModules(ids);
        selectModules([]);
    }
    // 属性窗口只删除正在查看的模块。
    function removeOne(id: string) {
        remove([id]);
    }
    // 一次删除当前模块集合或单条连线。
    function removeSelected() {
        if (edge !== null) {
            deleteConnections(new Set([edge]));
            selectModules([]);
            return;
        }
        remove(modules);
    }
    // 内嵌节点在它们自己的图中封装。不同父级的选区不能合并坐标。
    const parentId = index.byId.get(modules[0])?.parentId;
    const canWrap = parentId !== undefined && modules.every((id) => {
        return index.byId.get(id)?.parentId === parentId;
    });
    // 封装后选中新生成的父模块。
    function wrap() {
        if (!canWrap) return;
        const id = groupModulesInScope(
            modules,
            parentId,
            text("group"),
        );
        selectModules([id]);
    }
    // 解包后选中恢复到本层的直属模块。
    function unwrap() {
        const id = modules[0];
        const children = index.children.get(id) ?? [];
        ungroupModule(id);
        selectModules(
            children.map((child) => {
                return child.id;
            }),
        );
    }
    return {
        canWrap,
        removeOne,
        removeSelected,
        wrap,
        unwrap,
    };
}
