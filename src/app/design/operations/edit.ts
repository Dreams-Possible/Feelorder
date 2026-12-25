// 所有编辑都基于当前文档提交新内容，保留其他层级及未编辑的扩展字段。
import {
    DiagramData,
    type Module,
    type Port,
    type DataType,
    type Connection,
    type Diagram,
    type Layout,
} from "../../share/document";

import {
    createPort,
    newId,
} from "./create";
import { descendants } from "../hierarchy";

// 属性未变化或目标已删除时沿用原数组，避免无效操作占用历史或清空恢复记录。
function replaceItem<T extends { id: string }>(
    items: T[],
    next: T,
): T[] {
    const index = items.findIndex(function matches(item) {
        return item.id === next.id;
    });
    if (index < 0) return items;

    // 编辑对象采用不可变更新，未改动的端口列表和扩展对象沿用原引用。
    const previous = items[index];
    for (const key in next) {
        if (next[key] !== previous[key]) {
            const result = items.slice();
            result[index] = next;
            return result;
        }
    }
    return items;
}

// 把已确定位置的模块加入当前层，同时登记布局。
export function insertModule(
    parentId: string,
    module: Module,
    position: {
        x: number;
        y: number;
    },
) {
    DiagramData.update(function insert(doc) {
        return {
            ...doc,
            modules: [
                ...doc.modules,
                {
                    ...module,
                    parentId,
                },
            ],
            layout: [
                ...doc.layout,
                {
                    moduleId: module.id,
                    position,
                },
            ],
        };
    });
    return module.id;
}

// 一次性插入整组模块、布局和内部连线，撤销时一起移除。
export function insertModules(batch: Pick<Diagram, "modules" | "connections" | "layout">) {
    DiagramData.update(function insert(doc) {
        return {
            ...doc,
            modules: [...doc.modules, ...batch.modules],
            layout: [...doc.layout, ...batch.layout],
            connections: batch.connections.length ? [...doc.connections, ...batch.connections] : doc.connections,
        };
    });
}

// 删除整个选中分支，同时移除所属位置及所有关联连线。
export function deleteModules(ids: string[]) {
    DiagramData.update(function remove(doc) {
        const removed = descendants(doc.modules, ids);
        const modules = doc.modules.filter(function keepModule(item) {
            return !removed.has(item.id);
        });
        if (modules.length === doc.modules.length) return doc;
        return {
            ...doc,
            modules,
            layout: doc.layout.filter((l) => {
                return !removed.has(l.moduleId);
            }),
            connections: doc.connections.filter((c) => {
                return (
                    !removed.has(c.scopeId) &&
                    !removed.has(c.from.moduleId) &&
                    !removed.has(c.to.moduleId)
                );
            }),
        };
    });
}

// 更新指定模块，不改变它在同一层的顺序。仅文本框输入时传入当前文字，供失焦时合并历史。
export function replaceModule(
    module: Module,
    textValue?: string,
) {
    // 仅替换被编辑的模块，保留其余模块的快照引用。
    function replace(doc: Diagram) {
        const modules = replaceItem(
            doc.modules,
            module,
        );
        if (modules === doc.modules) return doc;
        return {
            ...doc,
            modules,
        };
    }
    DiagramData.update(
        replace,
        textValue,
    );
}

// 端口默认使用目录中的第一个类型。
export function addPort(
    module: Module,
    direction: "inputs" | "outputs",
    type: DataType,
    name: string,
) {
    const port = createPort(
        name,
        type.id,
        new Set([...module.inputs, ...module.outputs].map((item) => item.id)),
    );
    replaceModule({
        ...module,
        [direction]: [
            ...module[direction],
            port,
        ],
    });
}

// 端口编号只在模块内唯一，修改范围限制在选中模块的对应一侧。
export function replacePort(
    module: Module,
    direction: "inputs" | "outputs",
    port: Port,
    textValue?: string,
) {
    const ports = replaceItem(
        module[direction],
        port,
    );
    if (ports === module[direction]) return;
    replaceModule(
        {
            ...module,
            [direction]: ports,
        },
        textValue,
    );
}

// 移除端口时同时断开模块内外通过它转接的连线。
export function deletePort(
    module: Module,
    id: string,
) {
    function matches(endpoint: Connection["from"]) {
        return endpoint.moduleId === module.id && endpoint.portId === id;
    }
    DiagramData.update(function remove(doc) {
        const changed = {
            ...module,
            inputs: module.inputs.filter((p) => {
                return p.id !== id;
            }),
            outputs: module.outputs.filter((p) => {
                return p.id !== id;
            }),
        };
        if (
            changed.inputs.length === module.inputs.length &&
            changed.outputs.length === module.outputs.length
        ) return doc;
        return {
            ...doc,
            modules: doc.modules.map((item) => {
                if (item.id === module.id) return changed;
                return item;
            }),
            connections: doc.connections.filter((c) => {
                return !matches(c.from) && !matches(c.to);
            }),
        };
    });
}

// 批量移除选中连线，不影响端口定义。
export function deleteConnections(ids: Set<string>) {
    DiagramData.update(function remove(doc: Diagram) {
        const connections = doc.connections.filter(function keepConnection(item) {
            return !ids.has(item.id);
        });
        if (connections.length === doc.connections.length) return doc;
        return {
            ...doc,
            connections,
        };
    });
}

// 修改连线说明时保留两端及所属层级。
export function commentConnection(
    id: string,
    comment: string,
) {
    // 只在连线存在且新注释有变化时写入。
    function change(doc: Diagram) {
        const index = doc.connections.findIndex(function matches(item) {
            return item.id === id;
        });
        if (index < 0 || doc.connections[index].comment === comment) return doc;
        const connections = doc.connections.slice();
        connections[index] = {
            ...connections[index],
            comment,
        };
        return {
            ...doc,
            connections,
        };
    }
    DiagramData.update(
        change,
        comment,
    );
}

// 两端已换算成文档中的模块和端口编号。
export function addConnection(
    scopeId: string,
    from: Connection["from"],
    to: Connection["to"],
) {
    DiagramData.update(function connect(document) {
        const id = newId(new Set(document.connections.map((item) => item.id)));
        return {
            ...document,
            connections: [
                ...document.connections,
                { id, scopeId, from, to, comment: "" },
            ],
        };
    });
}

// 拖动、多选移动和键盘移动共用一次布局更新。
export function moveModules(
    pending: ReadonlyMap<
        string,
        Layout["position"]
    >,
) {
    if (!pending.size) return;
    DiagramData.update(function move(document) {
        let changed = false;
        const layout = document.layout.map((item) => {
            const position = pending.get(item.moduleId);
            if (!position || (position.x === item.position.x && position.y === item.position.y))
                return item;
            changed = true;
            return {
                ...item,
                position: { ...item.position, x: position.x, y: position.y },
            };
        });
        if (!changed) return document;
        return {
            ...document,
            layout,
        };
    });
}
