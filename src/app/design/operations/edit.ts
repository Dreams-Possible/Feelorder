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
import {
    descendants,
    wrapSelection,
    unwrapModule,
} from "./subgraphs";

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
        const removed = descendants(
            doc,
            ids,
        );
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

// 移除端口时同时断开父图和子图内通过它转接的连线。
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

// 统计整份文档中的端口引用，未打开的子图也参与检查。
export function typeUsage(modules: Module[]) {
    const usage = new Map<
        string,
        number
    >();
    for (const module of modules) {
        for (const ports of [
            module.inputs,
            module.outputs,
        ]) {
            for (const port of ports)
                usage.set(
                    port.typeId,
                    (usage.get(port.typeId) ?? 0) + 1,
                );
        }
    }
    return usage;
}

// 建立可供端口引用的新类型。
export function addType(name: string) {
    const type = {
        id: newId(),
        name,
        color: "",
        extensions: {},
    };
    DiagramData.update(function add(doc) {
        return {
            ...doc,
            types: [
                ...doc.types,
                type,
            ],
        };
    });
    return type.id;
}

// 修改名称或颜色时保留原有类型编号。
export function replaceType(
    type: DataType,
    textValue?: string,
) {
    // 重置已经是默认值的颜色时保留原文档。
    function replace(doc: Diagram) {
        const types = replaceItem(
            doc.types,
            type,
        );
        if (types === doc.types) return doc;
        return {
            ...doc,
            types,
        };
    }
    DiagramData.update(
        replace,
        textValue,
    );
}

// 已有端口引用的类型不能移除。
export function deleteType(id: string) {
    DiagramData.update(function remove(doc) {
        if (typeUsage(doc.modules).has(id)) return doc;
        const types = doc.types.filter(function keepType(item) {
            return item.id !== id;
        });
        if (types.length === doc.types.length) return doc;
        return {
            ...doc,
            types,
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

// 修改连线说明时保留两端及所属子图。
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

// 跨越接口的连线与封装节点一起提交，避免中间状态出现在侧栏。
export function groupModulesInScope(
    ids: string[],
    scope: string,
    name: string,
) {
    let groupId = "";
    DiagramData.update(function group(document) {
        const result = wrapSelection(
            document,
            ids,
            scope,
            name,
        );
        groupId = result.group.id;
        return result.document;
    });
    return groupId;
}

// 解包只提升直属子模块，嵌套层级仍由文档规则维护。
export function ungroupModule(id: string) {
    DiagramData.update(function ungroup(document) {
        return unwrapModule(
            document,
            id,
        );
    });
}

// 两端已换算成文档中的模块和端口编号。
export function addConnection(
    scopeId: string,
    from: Connection["from"],
    to: Connection["to"],
) {
    const connection = {
        id: newId(),
        scopeId,
        from,
        to,
        comment: "",
    };
    DiagramData.update(function connect(document) {
        return {
            ...document,
            connections: [
                ...document.connections,
                connection,
            ],
        };
    });
}

// 拖动、多选移动和键盘移动共用一次布局更新，纯尺寸变化不标记文件已修改。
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
                position,
            };
        });
        if (!changed) return document;
        return {
            ...document,
            layout,
        };
    });
}
