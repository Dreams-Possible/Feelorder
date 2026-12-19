// 将当前层的真实模块和封装接口转换成画布上的模块与连线。
import type {
    Connection,
    Endpoint,
    Layout,
    Module,
} from "../../share/document";
import type { indexModules } from "../hierarchy";
import { geometry } from "../geometry";

// 每份画布分配一对临时编号，避免封装接口和真实模块混淆。
export interface BoundaryIds {
    input: string;
    output: string;
}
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

// 左右虚拟模块只存在于当前层的视图中，接口身份来自封装模块自身。
export function projectModules(
    index: ReturnType<typeof indexModules>,
    scopeId: string,
    ids: BoundaryIds,
    labels: {
        input: string;
        output: string;
    },
) {
    const children = index.children.get(scopeId) ?? [];
    const owner = index.byId.get(scopeId);
    const boundaries = new Map<
        string,
        "input" | "output"
    >();
    if (!owner)
        return {
            modules: children,
            children,
            boundaries,
        };
    const input: Module = {
        id: ids.input,
        name: labels.input,
        comment: owner.comment,
        inputs: [],
        outputs: owner.inputs,
        extensions: {},
        parentId: scopeId,
        subgraph: false,
    };
    const output: Module = {
        id: ids.output,
        name: labels.output,
        comment: owner.comment,
        inputs: owner.outputs,
        outputs: [],
        extensions: {},
        parentId: scopeId,
        subgraph: false,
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
            ...children,
            output,
        ],
        children,
        boundaries,
    };
}

// 将当前子图的接口连接到画布两侧的临时节点。
export function projectConnections(
    links: Connection[],
    scopeId: string,
    ids: BoundaryIds,
) {
    const connections = links.filter((link) => {
        return link.scopeId === scopeId;
    });
    if (!scopeId) return connections;
    return connections.map((connection) => {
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
// 只读取当前层的坐标，并将图的输入和输出接口放到两侧。
export function projectPositions(
    view: ReturnType<typeof projectModules>,
    layout: ReadonlyMap<
        string,
        Position
    >,
    sizes: ReadonlyMap<
        string,
        {
            width: number;
            height: number;
        }
    >,
) {
    const positions = new Map<
        string,
        Position
    >();
    let left = Infinity,
        top = Infinity,
        right = -Infinity,
        bottom = -Infinity;
    for (const module of view.children) {
        const position = layout.get(module.id)!;
        positions.set(
            module.id,
            position,
        );
        if (view.boundaries.size) {
            const size = sizes.get(module.id)!;
            left = Math.min(
                left,
                position.x,
            );
            top = Math.min(
                top,
                position.y,
            );
            right = Math.max(
                right,
                position.x + size.width,
            );
            bottom = Math.max(
                bottom,
                position.y + size.height,
            );
        }
    }
    if (!view.children.length) {
        left = 0;
        top = 0;
        right = geometry.subgraph.emptyWidth;
        bottom = geometry.subgraph.emptyHeight;
    }
    for (const [
        id,
        direction,
    ] of view.boundaries) {
        const size = sizes.get(id)!;
        let x = right + geometry.subgraph.interfaceGap;
        if (direction === "input") x = left - geometry.subgraph.interfaceGap - size.width;
        positions.set(
            id,
            {
                x,
                y: (top + bottom - size.height) / 2,
            },
        );
    }
    return positions;
}
// 子图内部的接线落到父模块的接口上，文档中只记录真实的端点编号。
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
    from: Endpoint,
    to: Endpoint,
) {
    const output = modules.get(from.moduleId)?.outputs.find((port) => {
        return port.id === from.portId;
    });
    const input = modules.get(to.moduleId)?.inputs.find((port) => {
        return port.id === to.portId;
    });
    return output !== undefined && output.typeId === input?.typeId;
}
