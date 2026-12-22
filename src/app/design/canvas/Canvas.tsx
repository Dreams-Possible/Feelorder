// 画布使用 React Flow 的节点、连线、缩放、平移和框选，向编辑页面报告用户意图。
import type {
    CSSProperties,
    RefObject,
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
import type { Diagram } from "../../share/document";
import type { indexModules } from "../hierarchy";
import { geometry } from "../geometry";

import {
    ContractNode,
    type ContractNodeType,
} from "./ContractNode";
import { ShowContent } from "./ModuleContent";
import { useGraph } from "./useGraph";
import { useOverview } from "./useOverview";
import type { useSelection } from "./useSelection";
import {
    fitOptions,
    useViewportNavigation,
} from "./useViewportNavigation";
import "./canvas.css";

const nodeTypes = { contract: ContractNode };
const multiKeys = [
    "Control",
    "Meta",
];

// 完整模式下字号达到自然大小后，继续放大只需 React Flow 缩放画布。
function displayZoom(state: ReactFlowState) {
    const naturalZoom = geometry.node.minTitleFontSize / geometry.node.titleFontSize;
    return Math.min(
        state.transform[2],
        Math.max(geometry.canvas.fullZoom, naturalZoom),
    );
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
    focusId?: string;
    onFocused: () => void;
    onEnter: (id: string) => void;
    onSelectEdge: (id: string) => void;
    onInspectEdge: (id: string) => void;
    onInspectModule: (id: string) => void;
    onInterfaceClick: () => void;
    onInterfaces: () => void;
    onFollow: () => void;
    onInvalid: (invalid: boolean) => void;
}

// 内置控制栏和大纲共用同一视口，子图接口只用来接线和查看父模块。
export function Canvas(props: CanvasProps) {
    const { theme } = useTheme();
    const zoom = useStore(displayZoom);
    const level = displayLevel(zoom);
    const graph = useGraph(
        props.diagram,
        props.index,
        props.scope,
        props.selection,
        props.onEnter,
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
    // React Flow 还会缩放整张画布，因此先将最低屏幕字号换算成画布内的字号。
    const titleSize = Math.max(
        geometry.node.titleFontSize,
        geometry.node.minTitleFontSize / zoom,
    );
    const style = {
        "--node-title-size": titleSize + "px",
        "--summary-radius": geometry.canvas.overviewRadius / zoom + "px",
        "--summary-border": geometry.node.borderWidth / zoom + "px",
    } as CSSProperties;
    useViewportNavigation(
        graph.nodes,
        props.scope,
        props.focusId,
        props.panel,
        props.onFocused,
    );

    const events: ReactFlowProps<ContractNodeType> = {
        // 单击仅改变选区，双击进入子图或查看模块详情。
        onNodeClick(
            _,
            node,
        ) {
            if (node.data.boundary) props.onInterfaceClick();
            else props.onFollow();
        },
        onNodeDoubleClick(
            _,
            node,
        ) {
            if (node.data.boundary) props.onInterfaces();
            else if (node.data.module.subgraph) props.onEnter(node.data.module.id);
            else props.onInspectModule(node.data.module.id);
        },
        // 选中一条连线时取消模块选区，避免删除命令同时指向两种对象。
        onEdgeClick(
            _,
            edge,
        ) {
            props.onSelectEdge(edge.id);
        },
        onEdgeContextMenu(
            event,
            edge,
        ) {
            event.preventDefault();
            props.onSelectEdge(edge.id);
        },
        onEdgeDoubleClick(
            _,
            edge,
        ) {
            props.onInspectEdge(edge.id);
        },
        // 清空选区后让已打开的属性面板回到选择提示。
        onPaneClick() {
            props.onFollow();
            props.selection.selectModules([]);
        },
        onConnectEnd(
            _,
            state,
        ) {
            props.onInvalid(state.isValid === false);
        },
    };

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
            data-detail={level}
            style={style}
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onlyRenderVisibleElements={true}
            elevateEdgesOnSelect={true}
            onNodesChange={graph.handleNodesChange}
            onNodeClick={events.onNodeClick}
            onNodeDoubleClick={events.onNodeDoubleClick}
            onNodeDragStart={props.onFollow}
            onEdgeClick={events.onEdgeClick}
            onEdgeDoubleClick={events.onEdgeDoubleClick}
            onEdgeContextMenu={events.onEdgeContextMenu}
            onPaneClick={events.onPaneClick}
            onConnect={graph.connect}
            onConnectEnd={events.onConnectEnd}
            isValidConnection={graph.canConnect}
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
            {canvas}
        </ShowContent.Provider>
    );
}
