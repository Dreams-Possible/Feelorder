// 画布使用 React Flow 的节点、连线、缩放、平移和框选，向编辑页面报告用户意图。
import {
    memo,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    type RefObject,
} from "react";
import {
    Background,
    Controls,
    MiniMap,
    ReactFlow,
    useStore,
    type ReactFlowProps,
    type ReactFlowState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { useTheme } from "../../../framework/theme";
import { ContextMenu } from "../../../workspace";
import { propertyItem } from "../../share/properties/actions";
import type { DesignTarget } from "../../share/navigation";
import type { Diagram } from "../../share/document";
import type { indexModules } from "../hierarchy";
import { geometry } from "../geometry";
import { isInputControl } from "../editMenu";

import {
    ContractNode,
    type ContractNodeType,
} from "./ContractNode";
import { ShowContent } from "./ModuleContent";
import { RequestLayout } from "./useCompactLayout";
import { useGraph } from "./useGraph";
import { useOverview } from "./useOverview";
import { ZoomStyle } from "./ZoomStyle";
import type { useSelection } from "./useSelection";
import {
    fitOptions,
    useViewportNavigation,
} from "./useViewportNavigation";
import "./canvas.css";

// 父框移动时，子节点的绝对坐标也变化。定位由 React Flow 负责，内部只依赖这五项。
const nodeTypes = {
    contract: memo(ContractNode, (previous, next) => (
        previous.id === next.id &&
        previous.data === next.data &&
        previous.selected === next.selected &&
        previous.width === next.width &&
        previous.height === next.height
    )),
};
const multiKeys = [
    "Control",
    "Meta",
];

// 只有允许归并时才需要精确倍率，其余区间内由样式组件单独跟随缩放。
function layoutZoom(state: ReactFlowState) {
    const zoom = state.transform[2];
    if (zoom >= geometry.canvas.fullZoom) return geometry.canvas.fullZoom;
    if (zoom >= geometry.canvas.titleZoom) return geometry.canvas.titleZoom;
    return Math.min(zoom, geometry.canvas.groupZoom);
}

// 显示等级只控制信息密度，名称字号跨等级连续变化。
function displayLevel(zoom: number) {
    if (zoom >= geometry.canvas.fullZoom) return "full";
    if (zoom >= geometry.canvas.titleZoom) return "title";
    return "overview";
}

// 页面决定打开哪一层、查看哪个对象，画布负责完成具体交互。
interface CanvasProps {
    diagram: Diagram;
    index: ReturnType<typeof indexModules>;
    scope: string;
    selection: ReturnType<typeof useSelection>;
    panel: RefObject<HTMLElement | null>;
    focus?: DesignTarget;
    onFocused: () => void;
    onEnter: (id: string) => void;
    onContextMenu: (point: Pick<MouseEvent, "clientX" | "clientY">, targets?: string[]) => void;
    onSelectEdge: (id: string) => void;
    onInspectEdge: (id: string) => void;
    onInterfaceClick: () => void;
    onInterfaces: () => void;
    onFollow: () => void;
    onInvalid: (invalid: boolean) => void;
}

// 内置控制栏和大纲共用同一视口，临时接口只用来接线和查看父模块。
export function Canvas(props: CanvasProps) {
    const { theme } = useTheme();
    const canvasId = useId();
    const zoom = useStore(layoutZoom);
    const level = displayLevel(zoom);
    const graph = useGraph(
        props.diagram,
        props.index,
        props.scope,
        props.selection,
        props.onSelectEdge,
    );
    const {
        nodes,
        edges,
    } = useOverview(
        graph.nodes,
        graph.edges,
        zoom,
    );
    useViewportNavigation(
        graph.nodes,
        graph.edges,
        props.scope,
        props.focus,
        props.panel,
        props.onFocused,
    );

    const events = useCanvasEvents(props, graph);

    // 概览已展示整体结构，留出右下角给模块名称。
    let miniMap;
    if (level !== "overview") {
        miniMap = (
            <MiniMap
                nodeColor="var(--theme-color-text-muted)"
                maskColor="var(--mini-mask)"
                pannable={true}
                zoomable={true}
            />
        );
    }
    const canvas = (
        <ReactFlow<ContractNodeType>
            {...events}
            data-canvas={canvasId}
            data-detail={level}
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onlyRenderVisibleElements={true}
            elevateEdgesOnSelect={true}
            connectionRadius={geometry.canvas.connectionRadius}
            multiSelectionKeyCode={multiKeys}
            selectionKeyCode="Shift"
            zoomOnDoubleClick={false}
            minZoom={geometry.canvas.minZoom}
            maxZoom={geometry.canvas.maxZoom}
            colorMode={theme}
            deleteKeyCode={null}
        >
            <Background
                gap={geometry.canvas.gridGap}
                size={geometry.canvas.gridSize}
                color="var(--grid)"
            />
            <Controls
                showInteractive={false}
                fitViewOptions={fitOptions}
            />
            {miniMap}
        </ReactFlow>
    );
    return (
        <ShowContent.Provider value={level === "full"}>
            <ZoomStyle canvasId={canvasId} portId={props.selection.portId} />
            <RequestLayout.Provider value={graph.requestLayout}>{canvas}</RequestLayout.Provider>
        </ShowContent.Provider>
    );
}

// React Flow 将事件函数传给所有节点和连线。只更新已提交的处理逻辑，保持监听函数稳定。
function useCanvasEvents(
    props: CanvasProps,
    graph: ReturnType<typeof useGraph>,
) {
    const latest = useRef({ props, graph });
    useLayoutEffect(() => {
        latest.current = { props, graph };
    });
    return useMemo<ReactFlowProps<ContractNodeType>>(() => ({
        onNodesChange(changes) {
            latest.current.graph.handleNodesChange(changes);
        },
        onNodeDragStart() {
            latest.current.props.onFollow();
        },
        onSelectionStart() {
            latest.current.props.selection.setBoxSelecting(true);
        },
        onSelectionEnd() {
            latest.current.props.selection.setBoxSelecting(false);
        },
        // 单击改变选区，双击进入任意真实模块。
        onNodeClick(event, node) {
            const { props } = latest.current;
            if (node.data.boundary) {
                props.onInterfaceClick();
                return;
            }
            props.onFollow();
            if (!event.ctrlKey && !event.metaKey && node.selected) {
                props.selection.revealModule(node.data.module.id);
            }
        },
        onNodeDoubleClick(_, node) {
            const { props } = latest.current;
            if (node.data.boundary) props.onInterfaces();
            else props.onEnter(node.data.module.id);
        },
        // 只把真实模块交给编辑菜单，正文输入区保留自己的交互。
        onNodeContextMenu(event, node) {
            if (node.data.boundary || isInputControl(event.target)) return;
            const { props } = latest.current;
            const id = node.data.module.id;
            const selected = props.selection.modules;
            props.onContextMenu(event, selected.includes(id) ? selected : [id]);
        },
        onSelectionContextMenu(event) {
            const { props } = latest.current;
            if (props.selection.modules.length) props.onContextMenu(event, props.selection.modules);
        },
        onPaneContextMenu(event) {
            latest.current.props.onContextMenu(event);
        },
        onEdgeClick(_, edge) {
            latest.current.props.onSelectEdge(edge.id);
        },
        onEdgeContextMenu(event, edge) {
            event.preventDefault();
            latest.current.props.onSelectEdge(edge.id);
            ContextMenu.open(event, [propertyItem("edge", edge.id)]);
        },
        onEdgeDoubleClick(_, edge) {
            latest.current.props.onInspectEdge(edge.id);
        },
        onPaneClick() {
            const { props } = latest.current;
            props.onFollow();
            props.selection.selectModules([]);
        },
        onConnect(connection) {
            latest.current.graph.connect(connection);
        },
        isValidConnection(connection) {
            return latest.current.graph.canConnect(connection);
        },
        onConnectEnd(_, state) {
            latest.current.props.onInvalid(state.isValid === false);
        },
    }), []);
}
