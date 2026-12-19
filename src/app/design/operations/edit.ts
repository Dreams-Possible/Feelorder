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

// 删除整个选中分支，同时移除所属位置及所有关联连线。
export function deleteModules(ids: string[]) {
    DiagramData.update(function remove(doc) {
        const removed = descendants(
            doc,
            ids,
        );
        return {
            ...doc,
            modules: doc.modules.filter((m) => {
                return !removed.has(m.id);
            }),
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

// 更新指定模块，不改变它在同一层的顺序。
export function replaceModule(module: Module) {
    DiagramData.update(function replace(doc) {
        return {
            ...doc,
            modules: doc.modules.map((item) => {
                if (item.id === module.id) return module;
                return item;
            }),
        };
    });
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
) {
    replaceModule({
        ...module,
        [direction]: module[direction].map((item) => {
            if (item.id === port.id) return port;
            return item;
        }),
    });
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
export function replaceType(type: DataType) {
    DiagramData.update(function replace(doc) {
        return {
            ...doc,
            types: doc.types.map((item) => {
                if (item.id === type.id) return type;
                return item;
            }),
        };
    });
}

// 已有端口引用的类型不能移除。
export function deleteType(id: string) {
    DiagramData.update(function remove(doc) {
        if (typeUsage(doc.modules).has(id)) return doc;
        return {
            ...doc,
            types: doc.types.filter((item) => {
                return item.id !== id;
            }),
        };
    });
}

// 批量移除选中连线，不影响端口定义。
export function deleteConnections(ids: Set<string>) {
    DiagramData.update(function remove(doc: Diagram) {
        return {
            ...doc,
            connections: doc.connections.filter((c) => {
                return !ids.has(c.id);
            }),
        };
    });
}

// 修改连线说明时保留两端及所属子图。
export function commentConnection(
    id: string,
    comment: string,
) {
    DiagramData.update(function change(doc) {
        return {
            ...doc,
            connections: doc.connections.map((c) => {
                if (c.id === id)
                    return {
                        ...c,
                        comment,
                    };
                return c;
            }),
        };
    });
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
