// 先检查文档字段，再检查图中各对象的引用关系。打开和保存共用相同规则。
import type {
    Diagram,
    Module,
} from "./model";

// 模块、连接、类型各自使用独立的编号范围，同一模块的输入输出共享编号范围。
function addId(
    ids: Set<string>,
    id: string,
    path: string,
) {
    if (!id || ids.has(id)) {
        throw new Error(`${path}.id 为空或重复`);
    }
    ids.add(id);
}

// 检查每条记录都有规定的文本字段，不自动补齐缺失值。
function checkFields(
    item: unknown,
    path: string,
    ...keys: string[]
) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw new Error(`${path} 应为对象`);
    }
    for (const key of keys) {
        if (typeof Reflect.get(item, key) !== "string") {
            throw new Error(`${path}.${key} 应为字符串`);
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
        checkFields(
            type,
            path,
            "id",
            "name",
            "color",
        );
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
        if (typeof module.subgraph !== "boolean") {
            throw new Error(`${path}.subgraph 应为布尔值`);
        }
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
        for (const axis of ["x", "y"] as const) {
            if (!Number.isFinite(entry.position?.[axis])) {
                throw new Error(`${path}.position.${axis} 应为有限数值`);
            }
        }
    }
}

// 沿父级逐层检查封装关系，遇到已验证的父链即可结束。
function checkParents(
    diagram: Diagram,
    modules: Map<string, Module>,
) {
    const checked = new Set<string>();
    for (const [index, module] of diagram.modules.entries()) {
        const path = `modules.json.modules[${index}].parentId`;
        const chain = new Set<string>();
        let current = module;
        while (current.parentId && !checked.has(current.id)) {
            if (chain.has(current.id)) {
                throw new Error(`${path} 存在循环封装`);
            }
            chain.add(current.id);
            const parent = modules.get(current.parentId);
            if (!parent?.subgraph) {
                throw new Error(`${path} 的上级 ${current.parentId} 不是有效的封装模块`);
            }
            current = parent;
        }
        for (const id of chain) {
            checked.add(id);
        }
    }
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
        if (link.scopeId && !modules.get(link.scopeId)?.subgraph) {
            throw new Error(`${path}.scopeId 引用了不存在的子图`);
        }
        for (const end of ["from", "to"] as const) {
            const endpoint = link[end];
            const module = modules.get(endpoint.moduleId);
            if (!module) {
                throw new Error(`${path}.${end}.moduleId 引用了不存在的模块`);
            }
            const boundary = module.id === link.scopeId;
            if (!boundary && module.parentId !== link.scopeId) {
                throw new Error(`${path}.${end}.moduleId 跨越子图边界`);
            }
            // 普通模块从输出发出、由输入接收。封装模块在自身子图内方向相反。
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

// 文档结构完整后，按编号检查类型、模块、端口、子图、连接和位置。
export function validate(diagram: Diagram) {
    checkFormat(diagram);
    const types = new Set<string>();
    for (const [index, type] of diagram.types.entries()) {
        addId(
            types,
            type.id,
            `types.json.types[${index}]`,
        );
    }
    const modules = new Map<string, Module>();
    for (const [index, module] of diagram.modules.entries()) {
        const path = `modules.json.modules[${index}]`;
        if (!module.id || modules.has(module.id)) {
            throw new Error(`${path}.id 为空或重复`);
        }
        modules.set(module.id, module);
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
    checkParents(
        diagram,
        modules,
    );
    checkConnections(
        diagram,
        modules,
    );
    checkLayout(
        diagram,
        modules,
    );
}
