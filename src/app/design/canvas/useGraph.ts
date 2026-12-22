// 将当前层交给 React Flow 编辑。文档保存模块和坐标，画布保留测量结果和手动尺寸。
import {
    useCallback,
    useLayoutEffect,
    useMemo,
    useState,
} from "react";
import { flushSync } from "react-dom";
import {
    useNodesState,
    useReactFlow,
    type Connection,
    type Dimensions,
    type Edge,
    type NodeChange,
    type NodeSelectionChange,
    type ResizeParams,
} from "@xyflow/react";

import type {
    Diagram,
    Layout,
} from "../../share/document";
import {
    addConnection,
    moveModules,
} from "../operations/edit";
import { newId } from "../operations/create";
import type { indexModules } from "../hierarchy";
import { useDesignText } from "../messages";

import type { ContractNodeType } from "./ContractNode";
import {
    buildEdges,
    buildNodes,
    selectNodes,
} from "./flowElements";
import {
    documentEndpoint,
    portsMatch,
    projectModules,
    resolveHandle,
} from "./subgraphView";
import type { useSelection } from "./useSelection";

// React Flow 返回相对父框的坐标。保存前去掉标题、接口和负坐标所需的显示偏移。
function documentPosition(
    position: Layout["position"],
    node?: ContractNodeType,
): Layout["position"] {
    const origin = node?.data.origin;
    if (origin) return {
        x: position.x - origin.x,
        y: position.y - origin.y,
    };
    return {
        x: position.x,
        y: position.y,
    };
}

// 只把用户指定的宽高保留到本次编辑结束。
type Sizes = Map<
    string,
    Dimensions
>;

// 文档和选区决定显示内容，拖动中的坐标由 React Flow 更新。
export function useGraph(
    diagram: Diagram,
    index: ReturnType<typeof indexModules>,
    scope: string,
    selection: ReturnType<typeof useSelection>,
    onEnter: (id: string) => void,
    onSelectEdge: (id: string) => void,
) {
    const text = useDesignText();
    const { getNode } = useReactFlow<ContractNodeType>();
    const input = text("input");
    const output = text("output");
    const warning = text("mismatch");
    const label = text("connectionHitLabel");
    const [ids] = useState(() => {
        return {
            input: newId(),
            output: newId(),
        };
    });
    const [
        sizes,
        setSizes,
    ] = useState<Sizes>(new Map());
    const [
        nodes,
        setNodes,
        applyChanges,
    ] = useNodesState<ContractNodeType>([]);
    const [
        edges,
        setEdges,
    ] = useState<Edge[]>([]);
    const {
        modules: selected,
        edge: selectedEdge,
        changeSelection,
    } = selection;

    // 侧栏和当前子图使用相同的父子关系，左右两侧额外显示封装模块的接口。
    const view = useMemo(
        () => {
            return projectModules(
                index,
                scope,
                ids,
                {
                    input,
                    output,
                },
            );
        },
        [
            index,
            scope,
            ids,
            input,
            output,
        ],
    );
    const modules = useMemo(
        () => {
            return new Map(view.modules.map((module) => {
                return [
                    module.id,
                    module,
                ];
            }));
        },
        [view],
    );
    // 移动模块或收到尺寸测量时，端口仍引用原来的类型目录。
    const types = useMemo(
        () => new Map(diagram.types.map((type) => [type.id, type])),
        [diagram.types],
    );

    // 结束拉伸时保留本次手动大小，只有左上角的移动才会写入文档布局。
    const onResizeEnd = useCallback(
        (
            id: string,
            size: ResizeParams,
        ) => {
            setSizes(function remember(previous) {
                const next = new Map(previous);
                next.set(
                    id,
                    {
                        width: size.width,
                        height: size.height,
                    },
                );
                return next;
            });
            const positions = new Map<
                string,
                Layout["position"]
            >();
            positions.set(
                id,
                documentPosition(
                    size,
                    getNode(encodeURIComponent(id)),
                ),
            );
            moveModules(positions);
        },
        [getNode],
    );

    // 文档更新或切层时同步节点内容，沿用库在当前节点上记录的真实尺寸。
    const syncNodes = useCallback(
        () => {
            setNodes(function sync(current) {
                return buildNodes(
                    current,
                    view,
                    index,
                    diagram.layout,
                    sizes,
                    types,
                    onEnter,
                    onResizeEnd,
                );
            });
        },
        [
            view,
            index,
            diagram.layout,
            sizes,
            types,
            onEnter,
            onResizeEnd,
            setNodes,
        ],
    );

    useLayoutEffect(
        syncNodes,
        [syncNodes],
    );

    // 选区独立于布局。切层或新增模块时，等相应节点创建后再同步侧栏和画布的选择。
    useLayoutEffect(
        () => {
            setNodes((current) => selectNodes(current, selected));
        },
        [
            selected,
            view,
            setNodes,
        ],
    );

    // 框选只包含模块，连线单独选择。形状、端点和点击热区使用内置连线。
    useLayoutEffect(
        () => {
            setEdges(buildEdges(
                diagram.connections,
                scope,
                view.scopes,
                ids,
                modules,
                selectedEdge,
                label,
                warning,
                onSelectEdge,
            ));
        },
        [
            diagram.connections,
            scope,
            view.scopes,
            ids,
            modules,
            selectedEdge,
            label,
            onSelectEdge,
            warning,
        ],
    );

    // 分开处理选区和几何变化。鼠标释放与方向键移动都会给出明确结束的坐标。
    function handleNodesChange(changes: NodeChange<ContractNodeType>[]) {
        // 选区与文档只使用文件中的原始编号。
        const selectedChanges: NodeSelectionChange[] = [];
        let resizing = false;
        let measured = false;
        const positions = new Map<
            string,
            Layout["position"]
        >();
        for (const item of changes) {
            if (item.type === "select") {
                selectedChanges.push({
                    ...item,
                    id: decodeURIComponent(item.id),
                });
            } else if (item.type === "dimensions") {
                if (item.resizing) resizing = true;
                if (item.resizing === undefined) measured = true;
            } else if (item.type === "position" && item.dragging === false && item.position) {
                positions.set(
                    decodeURIComponent(item.id),
                    documentPosition(
                        item.position,
                        getNode(item.id),
                    ),
                );
            }
        }
        // 选择只通过 changeSelection 回传，纯选区变化不再写入布局节点。
        if (selectedChanges.length) {
            changeSelection(selectedChanges);
            changes = changes.filter((item) => item.type !== "select");
            if (!changes.length) return;
        }
        // 拉伸时在本次鼠标事件内完成尺寸更新，避免在浏览器测量上一帧时再次改动宽高。
        if (resizing) {
            flushSync(() => {
                applyChanges(changes);
            });
            return;
        }
        applyChanges(changes);
        // 用 React Flow 本次测得的高度更新父框和左右端子，不写入用户的尺寸设置。
        if (measured && (scope || view.scopes.size > 1)) syncNodes();
        moveModules(positions);
    }

    // 拖线预览和实际接线都按同一对端口验证类型。
    function endpoints(link: Connection | Edge) {
        if (!link.sourceHandle || !link.targetHandle) return;
        const source = modules.get(decodeURIComponent(link.source));
        const target = modules.get(decodeURIComponent(link.target));
        if (!source || !target) return;
        const from = resolveHandle(
            source,
            link.sourceHandle,
        );
        const to = resolveHandle(
            target,
            link.targetHandle,
        );
        // 同屏展示不改变作用域，不能跳过封装接口直接接到其他层。
        if (from.scope !== to.scope) return;
        if (!portsMatch(
            modules,
            from.scope,
            from.endpoint,
            to.endpoint,
        )) return;
        return {
            scope: from.scope,
            from: from.endpoint,
            to: to.endpoint,
        };
    }

    // 禁止接到类型不一致的端口。
    function canConnect(link: Connection | Edge) {
        return endpoints(link) !== undefined;
    }

    // 在修改文档前把子图两侧的接口还原到封装模块。
    function connect(link: Connection) {
        const pair = endpoints(link);
        if (!pair) return;
        addConnection(
            pair.scope,
            documentEndpoint(
                pair.from,
                scope,
                ids,
            ),
            documentEndpoint(
                pair.to,
                scope,
                ids,
            ),
        );
    }
    return {
        nodes,
        edges,
        handleNodesChange,
        canConnect,
        connect,
    };
}
