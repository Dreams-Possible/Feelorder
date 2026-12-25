// 独立类型画布。双击任何类型均可进入，新增项属于当前面包屑所指向的类型。
import { Fragment, memo, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
    Background,
    BackgroundVariant,
    Panel,
    ReactFlow,
    ReactFlowProvider,
    useReactFlow,
    useStore,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ChevronRight, Maximize, Minus, Plus, SlidersHorizontal } from "lucide-react";

import { ContextMenu } from "../../workspace";
import { typeCanvasId } from "../share/editors";
import { useNavigation, useParentShortcut } from "../share/navigation";
import { propertyItem, usePropertyAction } from "../share/properties/actions";
import { DiagramData, type Diagram } from "../share/document";
import { Dropdown } from "../share/Dropdown";
import { PropertyWindow } from "../share/properties/PropertyWindow";
import { indexTypes } from "./hierarchy";
import { layoutTypes, type Rect } from "./layout";
import { useTypeText } from "./messages";
import { enterType, revealType, selectType, useTypeView } from "./navigation";
import { addType, typeUsage } from "./operations";
import { TypeCard, type TypeNode } from "./TypeCard";
import { TypeForm } from "./TypeForm";

// 框架保留后台画布。切换选区或编辑模块端口时，未受影响的类型卡片不必重绘。
const nodeTypes = {
    typeCard: memo(TypeCard, (before, after) => (
        before.data.box === after.data.box &&
        before.data.count === after.data.count &&
        before.selected === after.selected
    )),
};
const minZoom = 0.01;
const maxZoom = 3;

// 平移时不更新卡片，只有跨过显示阈值才切换说明文字。
function ZoomControls({ fit }: { fit: () => void }) {
    const { zoomIn, zoomOut } = useReactFlow();
    const percent = useStore((state) => Math.round(state.transform[2] * 100));
    const text = useTypeText();
    return (
        <Panel position="bottom-left" className="type-controls">
            <button title={text("zoomOut")} aria-label={text("zoomOut")} onClick={() => zoomOut()}>
                <Minus size={15} />
            </button>
            <span>{percent}%</span>
            <button title={text("zoomIn")} aria-label={text("zoomIn")} onClick={() => zoomIn()}>
                <Plus size={15} />
            </button>
            <button title={text("fit")} aria-label={text("fit")} onClick={fit}>
                <Maximize size={14} />
            </button>
        </Panel>
    );
}

function TypeCanvas({ diagram }: { diagram: Diagram }) {
    const text = useTypeText();
    const { path, selected, reveal } = useTypeView();
    const scope = path[path.length - 1] ?? "";
    const index = useMemo(() => indexTypes(diagram.types), [diagram.types]);
    const usage = useMemo(() => typeUsage(diagram.modules), [diagram.modules]);
    const scene = useMemo(() => layoutTypes(index, scope), [index, scope]);
    const nodes = useMemo<TypeNode[]>(() => scene.nodes.map((node) => ({
        ...node,
        selected: node.id === selected,
        data: { ...node.data, count: usage.get(node.id) ?? 0 },
    })), [scene, selected, usage]);

    const [inspect, setInspect] = useState(false);
    const panel = useRef<HTMLElement>(null);
    const item = index.byId.get(selected);
    const showPanel = !!item && inspect;
    function closeInspector() {
        setInspect(false);
    }
    function toggleInspector() {
        if (item) setInspect(!showPanel);
    }
    usePropertyAction(
        typeCanvasId,
        item ? { kind: "type", id: item.id } : null,
        () => setInspect(true),
        toggleInspector,
    );

    const { setViewport, viewportInitialized } = useReactFlow<TypeNode>();
    const width = useStore((state) => state.width);
    const height = useStore((state) => state.height);
    const detailed = useStore((state) => state.transform[2] >= (scope ? 0.72 : 0.95));

    // 空间充足时避开右侧属性浮窗，窄窗口仍可平移画布、移动或关闭浮窗。
    function fit(rect: Rect = scene.bounds) {
        if (!rect.width || !rect.height || !width || !height) return;
        const available = width - (showPanel && width >= 680 ? 350 : 0);
        const zoom = Math.max(minZoom, Math.min(
            Math.max(available - 88, available * 0.75) / rect.width,
            Math.max(height - 96, height * 0.75) / rect.height,
            1.2,
        ));
        void setViewport({
            zoom,
            x: (available - rect.width * zoom) / 2 - rect.x * zoom,
            y: (height - rect.height * zoom) / 2 - rect.y * zoom - 8,
        });
    }

    const locate = useEffectEvent(() => {
        if (!viewportInitialized) return;
        const target = reveal?.id && reveal.id === selected ? scene.absolute.get(selected) : scene.bounds;
        fit(target);
    });
    // 不在用户改名、改颜色或平移时重置视口。
    useLayoutEffect(() => {
        locate();
    }, [viewportInitialized, width, height, reveal, scope, nodes.length, showPanel]);

    useNavigation(typeCanvasId, (target) => {
        if (target.kind !== "type") return;
        if (!target.id) enterType(index, "");
        else if (index.byId.has(target.id)) revealType(target.id, index);
    });

    useParentShortcut(typeCanvasId, scope, () => {
        enterType(index, path[path.length - 2] ?? "", scope);
    });

    function enter(id: string) {
        enterType(index, id);
    }
    function add() {
        const id = addType(text("new"), scope);
        if (!id) return;
        setInspect(true);
        revealType(id);
    }

    return (
        <div className="design-page type-page" data-detailed={detailed}>
            <div className="design-toolbar">
                <nav aria-label={text("root")}>
                    <button onClick={() => enter("")}>{text("root")}</button>
                    {path.map((id) => {
                        const label = index.byId.get(id)?.name || text("unnamed");
                        return (
                            <Fragment key={id}>
                                <ChevronRight size={14} />
                                <button title={label} onClick={() => enter(id)}>{label}</button>
                            </Fragment>
                        );
                    })}
                </nav>
                <div className="design-actions">
                    <button className="design-add" aria-label={text("add")} title={text("add")} onClick={add}>
                        <Plus size={16} /><span>{text("add")}</span>
                    </button>
                    <button
                        disabled={!item}
                        aria-pressed={showPanel}
                        title={text("properties")}
                        aria-label={text("properties")}
                        onClick={toggleInspector}
                    >
                        <SlidersHorizontal size={16} />
                    </button>
                    <Dropdown label={text("more")}>
                        <button disabled={!item || selected === scope} onClick={() => enter(selected)}>
                            {text("enter")}
                        </button>
                        <button onClick={() => fit()}>{text("fit")}</button>
                    </Dropdown>
                </div>
            </div>
            <div className="design-stage">
                <ReactFlow<TypeNode>
                    nodes={nodes}
                    nodeTypes={nodeTypes}
                    minZoom={minZoom}
                    maxZoom={maxZoom}
                    nodesDraggable={false}
                    nodesConnectable={false}
                    elementsSelectable={false}
                    elevateNodesOnSelect={false}
                    deleteKeyCode={null}
                    zoomOnDoubleClick={false}
                    onNodeClick={(_, node) => selectType(node.id)}
                    onNodeContextMenu={(event, node) => {
                        event.preventDefault();
                        selectType(node.id);
                        ContextMenu.open(event, [propertyItem("type", node.id)]);
                    }}
                    onNodeDoubleClick={(_, node) => enter(node.id)}
                    onPaneClick={() => selectType("")}
                >
                    <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="var(--type-dot)" />
                    <ZoomControls fit={() => fit()} />
                </ReactFlow>
                {!nodes.length && <div className="design-notice"><span>{text("empty")}</span></div>}
                {showPanel && (
                    <PropertyWindow element={panel} title={text("properties")} close={closeInspector}>
                        <TypeForm
                            key={item.id}
                            item={item}
                            parent={index.byId.get(item.parentId)}
                            hasChildren={index.children.has(item.id)}
                            count={usage.get(item.id) ?? 0}
                        />
                    </PropertyWindow>
                )}
            </div>
        </div>
    );
}

export function TypeEditor() {
    const file = DiagramData.useDocument();
    const text = useTypeText();
    if (!file) return <p className="design-hint">{text("noFile")}</p>;
    return (
        <ReactFlowProvider key={file.id}>
            <TypeCanvas diagram={file.data} />
        </ReactFlowProvider>
    );
}
