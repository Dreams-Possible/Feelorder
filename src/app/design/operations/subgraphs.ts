// 子图是模块的封装层级；四份文件继续平铺保存，以身份引用表达任意深度。
import {
    type Connection,
    type Diagram,
    type Port,
} from "../../share/document";

import {
    createModule,
    newId,
} from "./create";

// 保留模块/端口身份与扩展信息；只有封装接口需要分配新的端口身份。
function expose(port: Port): Port {
    return {
        ...port,
        id: newId(),
        extensions: { ...port.extensions },
    };
}
const endpointKey = (endpoint: Connection["from"]) => {
    return JSON.stringify([
        endpoint.moduleId,
        endpoint.portId,
    ]);
};

// 把同层选区移入新子图，跨边界的连接改由子图接口转接。
export function wrapSelection(
    document: Diagram,
    ids: string[],
    scopeId: string,
    name: string,
) {
    const requested = new Set(ids);
    const children = document.modules.filter((module) => {
        return requested.has(module.id) && module.parentId === scopeId;
    });
    if (!children.length) throw new Error("没有可封装的模块");
    const chosen = new Set(
        children.map((module) => {
            return module.id;
        }),
    );
    const index = new Map(
        children.map((module) => {
            return [
                module.id,
                module,
            ];
        }),
    );
    const positions = document.layout.filter((item) => {
        return chosen.has(item.moduleId);
    });
    const origin = positions.reduce(
        (
            minimum,
            item,
        ) => {
            return {
                x: Math.min(
                    minimum.x,
                    item.position.x,
                ),
                y: Math.min(
                    minimum.y,
                    item.position.y,
                ),
            };
        },
        {
            x: Infinity,
            y: Infinity,
        },
    );
    const group = {
        ...createModule(name),
        parentId: scopeId,
        subgraph: true,
    };
    const inputs = new Map<
        string,
        Port
    >(),
        outputs = new Map<
            string,
            Port
        >();
    const bridges: Connection[] = [];
    // 内部连线移到子作用域；穿越边界的连线通过新模块接口转接。
    const connections = document.connections.map((connection) => {
        if (connection.scopeId !== scopeId) return connection;
        const from = chosen.has(connection.from.moduleId),
            to = chosen.has(connection.to.moduleId);
        if (from && to) return {
            ...connection,
            scopeId: group.id,
        };
        if (!from && to) {
            const key = endpointKey(connection.to);
            let port = inputs.get(key);
            if (!port) {
                port = expose(
                    index.get(connection.to.moduleId)!.inputs.find((port) => {
                        return port.id === connection.to.portId;
                    })!,
                );
                inputs.set(
                    key,
                    port,
                );
                group.inputs.push(port);
                bridges.push({
                    id: newId(),
                    scopeId: group.id,
                    from: {
                        moduleId: group.id,
                        portId: port.id,
                    },
                    to: { ...connection.to },
                    comment: "",
                });
            }
            return {
                ...connection,
                to: {
                    moduleId: group.id,
                    portId: port.id,
                },
            };
        }
        if (from && !to) {
            const key = endpointKey(connection.from);
            let port = outputs.get(key);
            if (!port) {
                port = expose(
                    index.get(connection.from.moduleId)!.outputs.find((port) => {
                        return port.id === connection.from.portId;
                    })!,
                );
                outputs.set(
                    key,
                    port,
                );
                group.outputs.push(port);
                bridges.push({
                    id: newId(),
                    scopeId: group.id,
                    from: { ...connection.from },
                    to: {
                        moduleId: group.id,
                        portId: port.id,
                    },
                    comment: "",
                });
            }
            return {
                ...connection,
                from: {
                    moduleId: group.id,
                    portId: port.id,
                },
            };
        }
        return connection;
    });
    return {
        group,
        document: {
            ...document,
            modules: [
                ...document.modules.map((module) => {
                    if (chosen.has(module.id)) return {
                        ...module,
                        parentId: group.id,
                    };
                    return module;
                }),
                group,
            ],
            connections: [
                ...connections,
                ...bridges,
            ],
            layout: [
                ...document.layout.map((item) => {
                    if (chosen.has(item.moduleId))
                        return {
                            ...item,
                            position: {
                                x: item.position.x - origin.x,
                                y: item.position.y - origin.y,
                            },
                        };
                    return item;
                }),
                {
                    moduleId: group.id,
                    position: origin,
                },
            ],
        },
    };
}

// 迭代遍历后代，封装深度不受 JavaScript 调用栈限制。
export function descendants(
    document: Diagram,
    ids: Iterable<string>,
): Set<string> {
    const removed = new Set(ids),
        children = new Map<
            string,
            string[]
        >();
    for (const module of document.modules)
        if (module.parentId) {
            const list = children.get(module.parentId) ?? [];
            list.push(module.id);
            children.set(
                module.parentId,
                list,
            );
        }
    const queue = [...removed];
    for (let index = 0; index < queue.length; index++)
        for (const child of children.get(queue[index]) ?? [])
            if (!removed.has(child)) {
                removed.add(child);
                queue.push(child);
            }
    return removed;
}

// 解封装以接口连线拼接原关系；多输入/多输出扇出均保持，内部子图本身不展开。
export function unwrapModule(
    document: Diagram,
    id: string,
): Diagram {
    const group = document.modules.find((module) => {
        return module.id === id;
    });
    if (!group?.subgraph) return document;
    const scope = group.parentId,
        direct = new Set(
            document.modules
                .filter((module) => {
                    return module.parentId === id;
                })
                .map((module) => {
                    return module.id;
                }),
        );
    const origin = document.layout.find((item) => {
        return item.moduleId === id;
    })!.position;
    const internal = document.connections.filter((connection) => {
        return connection.scopeId === id;
    });
    const parents = document.connections.filter((connection) => {
        return connection.scopeId === scope;
    });
    const relevant = [
        ...parents,
        ...internal,
    ];
    const routes = new Map<
        string,
        Connection[]
    >();
    for (const connection of relevant)
        if (connection.from.moduleId === id) {
            const list = routes.get(connection.from.portId) ?? [];
            list.push(connection);
            routes.set(
                connection.from.portId,
                list,
            );
        }
    const lifted: Connection[] = [];
    const usedIds = new Set<string>();
    for (const entry of relevant.filter((connection) => {
        return connection.from.moduleId !== id && connection.to.moduleId === id;
    })) {
        const queue = [
            {
                link: entry,
                visited: new Set<string>(),
                comments: [entry.comment],
            },
        ];
        for (let cursor = 0; cursor < queue.length; cursor++) {
            const item = queue[cursor];
            const endpoint = item.link.to;
            if (endpoint.moduleId !== id) {
                // 外层连线保存原有编号与附加字段，内部桥接线只负责还原端点。
                let original = entry;
                if (entry.scopeId === id) original = item.link;
                let connectionId = original.id;
                // 一个接口展开为多条线时，只有第一条能沿用原编号。
                if (usedIds.has(connectionId)) connectionId = newId();
                usedIds.add(connectionId);
                lifted.push({
                    ...original,
                    id: connectionId,
                    from: { ...entry.from },
                    to: { ...endpoint },
                    scopeId: scope,
                    comment: [...new Set(item.comments.filter(Boolean))].join("\n"),
                });
                continue;
            }
            if (item.visited.has(endpoint.portId)) continue;
            const visited = new Set(item.visited);
            visited.add(endpoint.portId);
            for (const route of routes.get(endpoint.portId) ?? [])
                queue.push({
                    link: route,
                    visited,
                    comments: [
                        ...item.comments,
                        route.comment,
                    ],
                });
        }
    }
    return {
        ...document,
        modules: document.modules
            .filter((module) => {
                return module.id !== id;
            })
            .map((module) => {
                if (direct.has(module.id)) return {
                    ...module,
                    parentId: scope,
                };
                return module;
            }),
        connections: [
            ...document.connections.filter((connection) => {
                return (
                    connection.scopeId !== id &&
                    connection.from.moduleId !== id &&
                    connection.to.moduleId !== id
                );
            }),
            ...internal
                .filter((connection) => {
                    return connection.from.moduleId !== id && connection.to.moduleId !== id;
                })
                .map((connection) => {
                    return {
                        ...connection,
                        scopeId: scope,
                    };
                }),
            ...lifted,
        ],
        layout: document.layout
            .filter((item) => {
                return item.moduleId !== id;
            })
            .map((item) => {
                if (direct.has(item.moduleId))
                    return {
                        ...item,
                        position: {
                            x: item.position.x + origin.x,
                            y: item.position.y + origin.y,
                        },
                    };
                return item;
            }),
    };
}
