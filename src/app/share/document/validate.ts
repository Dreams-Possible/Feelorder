// 先检查文档字段，再检查图中各对象的引用关系。打开和保存共用相同规则。
import type {
    DataType,
    Diagram,
    Module,
} from "./model";

const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// 模块、连接、类型各自使用独立的编号范围，同一模块的输入输出共享编号范围。
function addId(
    ids: Set<string>,
    id: string,
    path: string,
) {
    if (ids.has(id)) {
        throw new Error(`${path}.id 重复`);
    }
    ids.add(id);
}

// 只检查明确列出的固定字段。顶层的 parentId 和 scopeId 是仅有的两种空引用。
function checkFields(
    item: unknown,
    path: string,
    ...keys: string[]
) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw new Error(`${path} 应为对象`);
    }
    for (const key of keys) {
        const value = Reflect.get(item, key);
        if (typeof value !== "string") {
            throw new Error(`${path}.${key} 应为字符串`);
        }
        if ((key === "parentId" || key === "scopeId") && value === "") continue;
        if ((key === "id" || key.endsWith("Id")) && !uuidV4.test(value)) {
            throw new Error(`${path}.${key} 应为小写 UUIDv4`);
        }
    }
}

// 颜色允许留空，指定颜色时使用六位十六进制值。
function checkColor(
    color: string,
    path: string,
) {
    if (color !== "" && !/^#[0-9a-f]{6}$/i.test(color)) {
        throw new Error(`${path}.color 应为空字符串或 #RRGGBB`);
    }
}

// 检查每份文件的主数组及其中各类记录的必填字段。
function checkFormat(diagram: Diagram) {
    const parts = [
        "modules",
        "connections",
        "layout",
        "types",
    ] as const;
    for (const name of parts) {
        if (!Array.isArray(diagram[name])) {
            throw new Error(`${name}.json.${name} 应为数组`);
        }
    }
    for (const [index, type] of diagram.types.entries()) {
        const path = `types.json.types[${index}]`;
        checkFields(type, path, "id", "name", "comment", "color");
        if (!Array.isArray(type.members)) {
            throw new Error(`${path}.members 应为数组`);
        }
        for (const [offset, member] of type.members.entries()) {
            checkFields(member, `${path}.members[${offset}]`, "id", "name", "comment");
        }
        checkFields(
            type.extensions,
            `${path}.extensions`,
        );
        checkColor(
            type.color,
            path,
        );
    }
    for (const [index, module] of diagram.modules.entries()) {
        const path = `modules.json.modules[${index}]`;
        checkFields(
            module,
            path,
            "id",
            "name",
            "comment",
            "content",
            "parentId",
        );
        checkFields(
            module.extensions,
            `${path}.extensions`,
        );
        for (const direction of ["inputs", "outputs"] as const) {
            const ports = module[direction];
            if (!Array.isArray(ports)) {
                throw new Error(`${path}.${direction} 应为数组`);
            }
            for (const [offset, port] of ports.entries()) {
                const field = `${path}.${direction}[${offset}]`;
                checkFields(
                    port,
                    field,
                    "id",
                    "name",
                    "comment",
                    "typeId",
                    "color",
                );
                checkFields(
                    port.extensions,
                    `${field}.extensions`,
                );
                checkColor(
                    port.color,
                    field,
                );
            }
        }
    }
    for (const [index, link] of diagram.connections.entries()) {
        const path = `connections.json.connections[${index}]`;
        checkFields(
            link,
            path,
            "id",
            "comment",
            "scopeId",
        );
        checkFields(
            link.from,
            `${path}.from`,
            "moduleId",
            "portId",
        );
        checkFields(
            link.to,
            `${path}.to`,
            "moduleId",
            "portId",
        );
    }
    for (const [index, entry] of diagram.layout.entries()) {
        const path = `layout.json.layout[${index}]`;
        checkFields(
            entry,
            path,
            "moduleId",
        );
        checkFields(entry.position, `${path}.position`);
        for (const axis of ["x", "y"] as const) {
            if (!Number.isFinite(entry.position[axis])) {
                throw new Error(`${path}.position.${axis} 应为有限数值`);
            }
        }
    }
}

// 先登记全部定义，允许引用排在后面的对象。只有定义的标识需要去重。
function indexDefinitions<T extends { id: string }>(items: T[], path: string) {
    const byId = new Map<string, T>();
    for (const [index, item] of items.entries()) {
        if (byId.has(item.id)) {
            throw new Error(`${path}[${index}].id 重复`);
        }
        byId.set(item.id, item);
    }
    return byId;
}

// 成员可以重复引用或共享同一类型。只有指回当前路径的引用才构成环。
// 显式栈保存每个类型下一条待查的引用，避免深层递归和重复展开已检查的分支。
function checkTypeReferences(types: DataType[]) {
    const byId = indexDefinitions(types, "types.json.types");
    const state = new Map<string, "visiting" | "done">();
    for (const type of types) {
        if (state.has(type.id)) continue;
        const stack = [{ type, next: 0 }];
        state.set(type.id, "visiting");
        while (stack.length) {
            const frame = stack[stack.length - 1];
            if (frame.next === frame.type.members.length) {
                state.set(frame.type.id, "done");
                stack.pop();
                continue;
            }

            const offset = frame.next++;
            const id = frame.type.members[offset].id;
            const status = state.get(id);
            if (status === "done") continue;
            const target = byId.get(id);
            if (!target || status === "visiting") {
                const path = `types.json.types[${types.indexOf(frame.type)}].members[${offset}].id`;
                if (!target) throw new Error(`${path} 引用了不存在的类型 ${id}`);
                throw new Error(`${path} 存在循环引用`);
            }
            state.set(id, "visiting");
            stack.push({ type: target, next: 0 });
        }
    }
    return byId;
}

// 每个模块只有一个父级，沿父链向上检查即可。
function checkModuleHierarchy(items: Module[]) {
    const path = "modules.json.modules";
    const byId = indexDefinitions(items, path);
    const checked = new Set<string>();
    for (const item of items) {
        if (!item.parentId || checked.has(item.id)) continue;
        const chain = new Set<string>();
        let current = item;
        while (current.parentId && !checked.has(current.id)) {
            chain.add(current.id);
            const parent = byId.get(current.parentId);
            if (!parent) {
                throw new Error(`${path}[${items.indexOf(current)}].parentId 引用了不存在的上级 ${current.parentId}`);
            }
            if (chain.has(parent.id)) {
                throw new Error(`${path}[${items.indexOf(current)}].parentId 存在循环包含`);
            }
            current = parent;
        }
        for (const id of chain) {
            checked.add(id);
        }
    }
    return byId;
}

// 连接必须留在所属图内。端口类型不匹配允许保留，供编辑时修正。
function checkConnections(
    diagram: Diagram,
    modules: Map<string, Module>,
) {
    const ids = new Set<string>();
    for (const [index, link] of diagram.connections.entries()) {
        const path = `connections.json.connections[${index}]`;
        addId(
            ids,
            link.id,
            path,
        );
        if (link.scopeId && !modules.has(link.scopeId)) {
            throw new Error(`${path}.scopeId 引用了不存在的模块`);
        }
        for (const end of ["from", "to"] as const) {
            const endpoint = link[end];
            const module = modules.get(endpoint.moduleId);
            if (!module) {
                throw new Error(`${path}.${end}.moduleId 引用了不存在的模块`);
            }
            const boundary = module.id === link.scopeId;
            if (!boundary && module.parentId !== link.scopeId) {
                throw new Error(`${path}.${end}.moduleId 不在连接所属层级内`);
            }
            // 在模块内部，自身的输入可以直接连到自身输出，不要求存在子模块。
            let ports = module.outputs;
            if ((boundary && end === "from") || (!boundary && end === "to")) {
                ports = module.inputs;
            }
            if (!ports.some((port) => {
                return port.id === endpoint.portId;
            })) {
                throw new Error(`${path}.${end}.portId 端口不存在或方向错误`);
            }
        }
    }
}

// 每个模块必须有且只有一个位置，删除的模块不能留下位置记录。
function checkLayout(
    diagram: Diagram,
    modules: Map<string, Module>,
) {
    const placed = new Set<string>();
    for (const [index, entry] of diagram.layout.entries()) {
        if (!modules.has(entry.moduleId) || placed.has(entry.moduleId)) {
            throw new Error(`layout.json.layout[${index}].moduleId 模块不存在或位置重复`);
        }
        placed.add(entry.moduleId);
    }
    for (const id of modules.keys()) {
        if (!placed.has(id)) {
            throw new Error(`layout.json.layout 缺少模块 ${id} 的位置`);
        }
    }
}

// 文档结构完整后，再检查层级、端口类型、连接和位置。
export function validate(diagram: Diagram) {
    checkFormat(diagram);
    const types = checkTypeReferences(diagram.types);
    const modules = checkModuleHierarchy(diagram.modules);
    for (const [index, module] of diagram.modules.entries()) {
        const path = `modules.json.modules[${index}]`;
        const ids = new Set<string>();
        for (const direction of ["inputs", "outputs"] as const) {
            for (const [offset, port] of module[direction].entries()) {
                const field = `${path}.${direction}[${offset}]`;
                addId(
                    ids,
                    port.id,
                    field,
                );
                if (!types.has(port.typeId)) {
                    throw new Error(`${field}.typeId 引用了不存在的类型`);
                }
            }
        }
    }
    checkConnections(
        diagram,
        modules,
    );
    checkLayout(
        diagram,
        modules,
    );
}
