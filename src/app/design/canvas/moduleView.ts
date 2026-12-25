// 从当前层向下展开所有模块。独立进入模块时在两侧展示它的临时接口。
import type {
    Connection,
    Endpoint,
    Layout,
    Module,
} from "../../share/document";
import type { indexModules } from "../hierarchy";

// 每份画布分配一对临时编号，避免接口和真实模块混淆。
export interface BoundaryIds {
    input: string;
    output: string;
}
// 每个模块的位置以它所属的图为原点。
export type Position = Layout["position"];
// 通过模块编号查找保存的位置。
export function indexLayout(layout: Layout[]) {
    return new Map(
        layout.map((item) => {
            return [
                item.moduleId,
                item.position,
            ];
        }),
    );
}

// 左右虚拟模块只存在于当前层的视图中，接口身份来自当前模块自身。
export function projectModules(
    index: ReturnType<typeof indexModules>,
    scopeId: string,
    ids: BoundaryIds,
    labels: {
        input: string;
        output: string;
    },
    connections: Connection[],
) {
    const children = index.children.get(scopeId) ?? [];
    // React Flow 要求父节点排在子节点之前。按层追加，保留同层文档顺序。
    const modules = [...children];
    const scopes = new Set([scopeId]);
    // 直通连接可以独立于子模块存在，它也需要为接线留出内部空间。
    const connected = new Set(connections.map((link) => link.scopeId));
    for (const module of modules) {
        const nested = index.children.get(module.id);
        if (nested || connected.has(module.id)) scopes.add(module.id);
        if (!nested) continue;
        for (const child of nested) modules.push(child);
    }
    const owner = index.byId.get(scopeId);
    const boundaries = new Map<
        string,
        "input" | "output"
    >();
    if (!owner)
        return {
            modules,
            scopes,
            children,
            boundaries,
        };
    const input: Module = {
        id: ids.input,
        name: labels.input,
        comment: "",
        content: "",
        inputs: [],
        outputs: owner.inputs,
        extensions: {},
        parentId: scopeId,
    };
    const output: Module = {
        id: ids.output,
        name: labels.output,
        comment: "",
        content: "",
        inputs: owner.outputs,
        outputs: [],
        extensions: {},
        parentId: scopeId,
    };
    boundaries.set(
        input.id,
        "input",
    );
    boundaries.set(
        output.id,
        "output",
    );
    return {
        modules: [
            input,
            ...modules,
            output,
        ],
        children,
        scopes,
        boundaries,
    };
}

// 每条线仍对应一条文档连接。只有本次单独打开的模块使用左右临时端子。
export function projectConnections(
    links: Connection[],
    scopes: ReadonlySet<string>,
    scopeId: string,
    ids: BoundaryIds,
) {
    const connections = links.filter((link) => {
        return scopes.has(link.scopeId);
    });
    if (!scopeId) return connections;
    return connections.map((connection) => {
        // 仍在画面内的模块自行承载接口，内外两侧的连线保持独立。
        if (connection.scopeId !== scopeId) return connection;
        let {
            from,
            to,
        } = connection;
        if (from.moduleId === scopeId)
            from = {
                ...from,
                moduleId: ids.input,
            };
        if (to.moduleId === scopeId)
            to = {
                ...to,
                moduleId: ids.output,
            };
        return {
            ...connection,
            from,
            to,
        };
    });
}
// 接口的内外手柄共享一个文档端口。编码后的编号不含冒号，可安全区分两侧。
const innerPrefix = "inner:";

// 内侧手柄的编号仅供 React Flow 使用。
export function handleId(
    portId: string,
    inner: boolean,
) {
    const id = encodeURIComponent(portId);
    if (inner) return innerPrefix + id;
    return id;
}

// 从手柄朝向确定连线层级。外侧属于父层，内侧属于模块自身。
export function resolveHandle(
    module: Module,
    handle: string,
) {
    let scope = module.parentId;
    let id = handle;
    if (handle.startsWith(innerPrefix)) {
        scope = module.id;
        id = handle.slice(innerPrefix.length);
    }
    return {
        scope,
        endpoint: {
            moduleId: module.id,
            portId: decodeURIComponent(id),
        },
    };
}

// 临时接口的接线落到当前模块的端口上，文档中只记录真实的端点编号。
export function documentEndpoint(
    endpoint: Endpoint,
    scope: string,
    ids: BoundaryIds,
): Endpoint {
    if (endpoint.moduleId !== ids.input && endpoint.moduleId !== ids.output) return endpoint;
    return {
        moduleId: scope,
        portId: endpoint.portId,
    };
}

// 新连接要求输出和输入类型相同。已有连接仍可显示，供用户修改类型。
export function portsMatch(
    modules: ReadonlyMap<
        string,
        Module
    >,
    scopeId: string,
    from: Endpoint,
    to: Endpoint,
) {
    const source = modules.get(from.moduleId);
    const target = modules.get(to.moduleId);
    if (!source || !target) return false;

    // 连接必须属于同一层。模块朝内的端口方向与对外声明相反。
    let outputs = source.outputs;
    let inputs = target.inputs;
    if (source.id === scopeId) outputs = source.inputs;
    else if (source.parentId !== scopeId) return false;
    if (target.id === scopeId) inputs = target.outputs;
    else if (target.parentId !== scopeId) return false;

    const output = outputs.find((port) => {
        return port.id === from.portId;
    });
    const input = inputs.find((port) => {
        return port.id === to.portId;
    });
    return output !== undefined && output.typeId === input?.typeId;
}
