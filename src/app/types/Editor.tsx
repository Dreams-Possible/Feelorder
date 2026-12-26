// 总览创建定义，进入类型后添加成员。双击引用时保留这次进入的具体路径。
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
import { ChevronDown, ChevronRight, Maximize, Minus, Plus, SlidersHorizontal } from "lucide-react";

import { ContextMenu } from "../../workspace";
import { typeCanvasId } from "../share/editors";
import { useNavigation, useParentShortcut } from "../share/navigation";
import { propertyItem, usePropertyAction } from "../share/properties/actions";
import { DiagramData, type Diagram } from "../share/document";
import { Dropdown } from "../share/Dropdown";
import { PropertyWindow } from "../share/properties/PropertyWindow";
import { allowedTypes, indexTypes } from "./hierarchy";
import { layoutTypes, visibleTypes, type Rect } from "./layout";
import { useTypeText } from "./messages";
import { enterType, returnTo, revealType, selectType, useTypeView } from "./navigation";
import { addMember, addType, typeUsage } from "./operations";
import { TypeCard, type TypeNode } from "./TypeCard";
import { MemberForm, TypeForm } from "./TypeForm";

// 框架保留后台画布。切换选区或编辑模块端口时，未受影响的类型卡片不必重绘。
const nodeTypes = {
    typeCard: memo(TypeCard, (before, after) => (
        before.data.box === after.data.box &&
        before.data.count === after.data.count &&
        before.data.compact === after.data.compact &&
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
    const size = Math.max(19, Math.min(40, 1000 / Math.max(1, percent)));
    return (
        <Panel position="bottom-left" className="type-controls">
            {percent <= 50 && <style>{`.type-page .type-summary { font-size: ${size}px; }`}</style>}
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

// 视口外多保留一圈。小幅拖动只更新 React Flow 的变换，不必重新投影引用树。
function useVisibleArea() {
    return useStore((state): Rect => {
        const [x, y, zoom] = state.transform;
        const tile = 480;
        const left = (Math.floor(-x / zoom / tile) - 1) * tile;
        const top = (Math.floor(-y / zoom / tile) - 1) * tile;
        return {
            x: left,
            y: top,
            width: (Math.ceil((state.width - x) / zoom / tile) + 1) * tile - left,
            height: (Math.ceil((state.height - y) / zoom / tile) + 1) * tile - top,
        };
    }, (a, b) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);
}

function TypeCanvas({ diagram }: { diagram: Diagram }) {
    const text = useTypeText();
    const { path, selected, reveal } = useTypeView();
    const scope = path[path.length - 1]?.id ?? "";
    const index = useMemo(() => indexTypes(diagram.types), [diagram.types]);
    const usage = useMemo(() => typeUsage(diagram.modules), [diagram.modules]);
    const scene = useMemo(() => layoutTypes(index, scope), [index, scope]);
    const area = useVisibleArea();
    // 远景下整组处理小到难以阅读的成员，放大或选中路径时自动展开。
    const threshold = useStore((state) => {
        const zoom = state.transform[2];
        return zoom < 0.1 ? Math.floor(12 / zoom) : 0;
    });
    const compact = useStore((state) => state.transform[2] < 0.5);
    const keep = threshold ? selected : "";
    const visible = useMemo(
        () => visibleTypes(scene.roots, area, threshold, keep),
        [scene, area, threshold, keep],
    );
    const nodes = useMemo<TypeNode[]>(() => visible.map((node) => ({
        ...node,
        selected: node.id === selected,
        data: { ...node.data, compact, count: usage.get(node.data.box.type.id) ?? 0 },
    })), [visible, selected, usage, compact]);

    const [inspect, setInspect] = useState(false);
    const panel = useRef<HTMLElement>(null);
    const box = scene.find(selected)?.box;
    const reference = box?.reference;
    const kind = reference ? "member" : "type";
    const showPanel = !!box && inspect;
    const options = useMemo(() => scope ? allowedTypes(index, scope) : [], [index, scope]);

    function closeInspector() {
        setInspect(false);
    }
    function toggleInspector() {
        if (box) setInspect(!showPanel);
    }
    usePropertyAction(
        typeCanvasId,
        box ? { kind, id: selected } : null,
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
        fit(reveal?.id && reveal.id === selected ? scene.find(selected)?.rect : scene.bounds);
    });
    // 只对明确的定位、窗口尺寸或面板显隐作出响应，渲染节点数量随平移变化。
    useLayoutEffect(() => {
        locate();
    }, [viewportInitialized, width, height, reveal, scope, showPanel]);

    useNavigation(typeCanvasId, (target) => {
        if (target.kind === "type") {
            if (!target.id || index.byId.has(target.id)) revealType(target.id);
        } else if (target.kind === "member" && index.byId.get(target.typeId)?.members[target.index]) {
            revealType(target.typeId + "/" + target.index);
        }
    });

    useParentShortcut(typeCanvasId, scope, () => returnTo(path.length - 1));

    function addDefinition() {
        const id = addType(text("new"));
        if (!id) return;
        setInspect(true);
        revealType(id);
    }
    function appendMember(typeId: string) {
        const slot = addMember(scope, typeId);
        if (slot === undefined) return;
        setInspect(true);
        revealType(scope + "/" + slot, true);
    }

    return (
        <div className="design-page type-page" data-detailed={detailed}>
            <div className="design-toolbar">
                <nav aria-label={text("root")}>
                    <button onClick={() => revealType("")}>{text("root")}</button>
                    {path.map((step, i) => {
                        const label = index.byId.get(step.id)?.name || text("unnamed");
                        return (
                            <Fragment key={step.id}>
                                <ChevronRight size={14} />
                                <button title={label} onClick={() => returnTo(i + 1)}>{label}</button>
                            </Fragment>
                        );
                    })}
                </nav>
                <div className="design-actions">
                    {scope ? (
                        <label className="type-member-add" title={text(options.length ? "addMember" : "noCandidates")}>
                            <Plus size={16} />
                            <select
                                aria-label={text("addMember")}
                                value=""
                                disabled={!options.length}
                                onChange={({ target }) => appendMember(target.value)}
                            >
                                <option value="" disabled hidden>{text("addMember")}</option>
                                {options.map((item) => (
                                    <option key={item.id} value={item.id}>{item.name || text("unnamed")}</option>
                                ))}
                            </select>
                            <ChevronDown size={14} />
                        </label>
                    ) : (
                        <button className="design-add" aria-label={text("add")} title={text("add")} onClick={addDefinition}>
                            <Plus size={16} /><span>{text("add")}</span>
                        </button>
                    )}
                    <button
                        disabled={!box}
                        aria-pressed={showPanel}
                        title={text("properties")}
                        aria-label={text("properties")}
                        onClick={toggleInspector}
                    >
                        <SlidersHorizontal size={16} />
                    </button>
                    <Dropdown label={text("more")}>
                        <button
                            disabled={!box || box.type.id === scope}
                            onClick={() => box && enterType(box.type.id, selected)}
                        >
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
                    onlyRenderVisibleElements
                    deleteKeyCode={null}
                    zoomOnDoubleClick={false}
                    onNodeClick={(_, node) => selectType(node.id)}
                    onNodeContextMenu={(event, node) => {
                        event.preventDefault();
                        selectType(node.id);
                        ContextMenu.open(event, [propertyItem(node.data.root ? "type" : "member", node.id)]);
                    }}
                    onNodeDoubleClick={(event, node) => {
                        // 进入顶层定义时 React Flow 可能复用同一个输入框，先结束原位置的文本编辑。
                        if (event.target instanceof HTMLElement) event.target.blur();
                        enterType(node.data.box.type.id, node.id);
                    }}
                    onPaneClick={() => selectType("")}
                >
                    <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="var(--type-dot)" />
                    <ZoomControls fit={() => fit()} />
                </ReactFlow>
                {!scene.roots.length && <div className="design-notice"><span>{text("empty")}</span></div>}
                {showPanel && (
                    <PropertyWindow
                        element={panel}
                        title={text(reference ? "memberProperties" : "properties")}
                        close={closeInspector}
                    >
                        {reference ? (
                            <MemberForm
                                key={selected}
                                owner={reference.owner}
                                index={reference.index}
                                options={reference.owner.id === scope ? options : allowedTypes(index, reference.owner.id)}
                            />
                        ) : (
                            <TypeForm
                                key={selected}
                                item={box.type}
                                portCount={usage.get(box.type.id) ?? 0}
                                memberCount={index.memberUsage.get(box.type.id) ?? 0}
                            />
                        )}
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
