// 每份文件拥有独立的画布交互状态，页面卸载不释放工作区文档。
import {
    useCallback,
    useImperativeHandle,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type KeyboardEvent,
    type PointerEvent,
} from "react";
import {
    ReactFlowProvider,
    useReactFlow,
    type Rect,
    type XYPosition,
} from "@xyflow/react";

import { useI18n } from "../../framework/i18n";
import {
    DiagramData,
    type Diagram,
} from "../share/document";
import { useNavigation, useParentShortcut, type DesignTarget } from "../share/navigation";
import { moduleCanvasId } from "../share/editors";
import { usePropertyAction } from "../share/properties/actions";
import { createModule } from "./operations/create";
import {
    deleteConnections,
    deleteModules,
    insertModule,
} from "./operations/edit";
import { copyModules, cutModules, pasteModules } from "./clipboard";
import { useSelection } from "./canvas/useSelection";
import { findPlacement } from "./canvas/placement";
import { nodeGeometry } from "./canvas/nodeGeometry";
import { Canvas } from "./canvas/Canvas";
import type { ContractNodeType } from "./canvas/ContractNode";
import {
    Inspector,
    type Target,
} from "./properties/Inspector";

import {
    indexModules,
    scopeTrail,
} from "./hierarchy";
import { canvasCommands, openCanvasMenu } from "./editMenu";
import { Toolbar } from "./Toolbar";
import { useDesignText } from "./messages";

// 使用工作区编号隔离选中项、属性草稿和视口。
export default function Editor() {
    const { translate } = useI18n();
    const file = DiagramData.useDocument();
    if (!file) return <p className="design-hint">{translate("design.noFile")}</p>;
    return (
        <ReactFlowProvider key={file.id}>
            <Page
                fileId={file.id}
                diagram={file.data}
            />
        </ReactFlowProvider>
    );
}

// 当前层的导航、选择和编辑目标统一在页面中衔接。
function Page(props: {
    fileId: number;
    diagram: Diagram;
}) {
    const { diagram } = props;
    const text = useDesignText();
    const container = useRef<HTMLDivElement>(null);
    const flow = useReactFlow<ContractNodeType>();
    const [
        scope,
        setScope,
    ] = useState("");

    const [
        mode,
        setMode,
    ] = useState<"closed" | "follow" | "interfaces">(
        "closed",
    );
    const [
        invalid,
        setInvalid,
    ] = useState(false);
    const panel = useRef<HTMLElement>(null);
    const index = useMemo(
        () => {
            return indexModules(diagram.modules);
        },
        [diagram.modules],
    );
    const selection = useSelection(props.fileId, index);
    const {
        selectModules,
        selectEdge,
        modules: selected,
        edge,
    } = selection;
    const [focus, setFocus] = useState<DesignTarget | undefined>({ kind: "module", id: "" });

    // 已打开的窗口跟随当前选择，关闭状态保持不变。
    const followSelection = useCallback(
        () => {
            setInvalid(false);
            setMode(function follow(previous) {
                if (previous === "closed") return previous;
                return "follow";
            });
        },
        [],
    );

    // 切换层级保留属性窗口开关。返回上层时选中刚离开的模块。
    const enter = useCallback(
        (id: string, highlight?: string) => {
            setFocus({ kind: "module", id: "" });
            selectModules(highlight ? [highlight] : []);
            followSelection();
            setScope(id);
        },
        [
            selectModules,
            followSelection,
        ],
    );

    useParentShortcut(moduleCanvasId, scope, () => {
        const current = index.byId.get(scope);
        if (current) enter(current.parentId, current.id);
    });

    // 删除、撤销或恢复后，在画布显示前修正已失效的层级、定位请求和选区。
    const previousIndex = useRef(index);
    useLayoutEffect(
        function reconcileView() {
            // 当前模块被移除时沿原文档的父链回退，空模块仍可停留。
            let nextScope = scope;
            while (nextScope && !index.byId.has(nextScope)) {
                nextScope = previousIndex.current.byId.get(nextScope)?.parentId ?? "";
            }
            if (nextScope !== scope) {
                enter(nextScope);
                return;
            }
            previousIndex.current = index;

            // 当前层仍在时保留视口和仍有效的选择，避免删除键作用于已消失的对象。
            if (focus?.id) {
                const valid = focus.kind === "connection"
                    ? diagram.connections.some((link) => link.id === focus.id && link.scopeId === scope)
                    : index.byId.get(focus.kind === "port" ? focus.moduleId : focus.id)?.parentId === scope;
                if (!valid) setFocus(undefined);
            }
            if (edge !== null) {
                // 删除端口或模块时，所选连线也可能随之消失。
                const exists = diagram.connections.some(function isSelected(link) {
                    return link.id === edge;
                });
                if (!exists) selectModules([]);
            } else if (selected.length) {
                // 多选时仅剔除本次编辑移除的模块。
                const remaining = selected.filter(function stillExists(id) {
                    return index.byId.has(id);
                });
                if (remaining.length !== selected.length) selectModules(remaining);
            }
        },
        [
            index,
            scope,
            enter,
            focus,
            edge,
            diagram.connections,
            selected,
            selectModules,
        ],
    );

    // 右键、键盘和单击都只改变选区，保留属性窗口的开关状态。
    const handleSelectEdge = useCallback(
        (id: string) => {
            selectEdge(id);
            followSelection();
        },
        [
            selectEdge,
            followSelection,
        ],
    );
    const finishFocus = useCallback(() => setFocus(undefined), []);

    // 先切到目标所在层。端口编号只在模块内唯一，连线则按自身作用域定位。
    useNavigation(moduleCanvasId, (target) => {
        if (target.kind === "type" || target.kind === "member") return;
        if (target.kind === "connection") {
            const link = diagram.connections.find((item) => item.id === target.id);
            if (!link) return;
            enter(link.scopeId);
            selectEdge(link.id);
        } else {
            if (!target.id) return enter("");
            const module = index.byId.get(target.kind === "port" ? target.moduleId : target.id);
            if (!module) return;
            if (target.kind === "port" &&
                !module.inputs.some((port) => port.id === target.id) &&
                !module.outputs.some((port) => port.id === target.id)) return;
            enter(module.parentId);
            selectModules([module.id], true, target.kind === "port" ? target.id : undefined);
        }
        setFocus(target);
    });

    // 双击连线时同时打开属性窗口。
    function inspectEdge(id: string) {
        selectEdge(id);
        showProperties();
    }
    // 关闭面板保留当前选区。
    function closeInspector() {
        setMode("closed");
    }
    // 打开后跟随选区，没有单一目标时由属性窗显示选择提示。
    function showProperties() {
        setMode("follow");
    }
    // 进入模块后，可从内部编辑它的输入和输出。
    function editInterfaces() {
        selectModules([]);
        setInvalid(false);
        setMode("interfaces");
    }
    // 单击接口只切换已打开的面板，双击或工具栏命令才主动打开。
    function handleInterfaceClick() {
        if (mode === "closed") {
            selectModules([]);
            setInvalid(false);
            return;
        }
        editInterfaces();
    }
    // 优先使用当前可见空位，空间不足时定位到新模块。
    function add() {
        const stage = container.current;
        if (!stage) return;
        const module = createModule(text("newModule"), new Set(index.byId.keys()));
        const placement = findPlacement(
            flow,
            stage,
            panel.current,
            nodeGeometry(module),
        );
        const id = insertModule(
            scope,
            module,
            placement.position,
        );
        selectModules([id]);
        setInvalid(false);
        setMode("follow");
        if (placement.focus || !panel.current || flow.getZoom() < 1) setFocus({ kind: "module", id });
    }

    // 用画布坐标统一不同父框里的选区，模块编号只在查询 React Flow 时编码。
    function boundsOf(id: string) {
        return flow.getNodesBounds([encodeURIComponent(id)]);
    }

    // 只有实际剪走模块才清空选区，单独选中的连线保持不变。
    function cut() {
        if (cutModules(selected, boundsOf)) selectModules([]);
    }

    function copy() {
        copyModules(selected, boundsOf);
    }

    // 属性窗口也能删除当前层的所属模块，层级回退统一交给 reconcileView。
    function removeOne(id: string) {
        deleteModules([id]);
        selectModules([]);
    }

    // 删除键和工具栏共用选区，每次只删除一条连线或一组模块。
    function removeSelected() {
        if (edge !== null) deleteConnections(new Set([edge]));
        else if (selected.length) deleteModules(selected);
        else return;
        selectModules([]);
    }

    // 沿用添加模块的空位查找，整组移动到当前打开的图中，只选中新副本的最外层。
    function paste(preferred?: XYPosition) {
        const stage = container.current;
        if (!stage) return;
        let reveal: Rect | undefined;
        const ids = pasteModules(scope, (size) => {
            const placement = findPlacement(flow, stage, panel.current, size, preferred);
            if (placement.focus) reveal = { ...placement.position, ...size };
            return placement.position;
        });
        if (!ids.length) return;
        selectModules(ids);
        followSelection();
        if (reveal) void flow.fitBounds(reveal);
    }

    // 全选以文档层级为准，包含屏幕外的直属模块，排除更深的后代和临时接口。
    function selectAll() {
        const children = index.children.get(scope) ?? [];
        selectModules(children.map((module) => module.id), false);
        followSelection();
    }
    useImperativeHandle(canvasCommands, () => ({
        fileId: props.fileId,
        scope,
        selected,
        enter,
        cut,
        copy,
        paste,
        selectAll,
    }));

    // 右键选区内的模块时保留多选，右键其他模块时仅操作该模块。
    function handleContextMenu(
        point: Pick<MouseEvent, "clientX" | "clientY">,
        targets?: string[],
    ) {
        if (targets && targets !== selected) {
            selectModules(targets);
            followSelection();
        }
        const position = flow.screenToFlowPosition({ x: point.clientX, y: point.clientY });
        openCanvasMenu(point, position, targets);
    }

    // 只响应画布内部的删除操作。属性输入、菜单和其他工作区界面不共享这个按键。
    function handleKey(event: KeyboardEvent<HTMLDivElement>) {
        if (event.key !== "Delete" && event.key !== "Backspace") return;
        if (event.defaultPrevented || event.repeat) return;
        if (
            event.target instanceof HTMLElement &&
            event.target.closest("input,textarea,select,button,[contenteditable=true]")
        )
            return;
        event.preventDefault();
        removeSelected();
    }
    // 点击画布后让删除键作用于当前选区，保留输入控件的焦点。
    function handleFocus(event: PointerEvent<HTMLDivElement>) {
        if (
            event.target instanceof Element &&
            event.target.closest("button,input,textarea,select")
        )
            return;
        event.currentTarget.focus({ preventScroll: true });
    }
    const trail = scopeTrail(
        index,
        scope,
    );
    let target: Target | null = null;
    if (edge !== null)
        target = {
            kind: "edge",
            id: edge,
        };
    if (selected.length === 1) {
        const item = index.byId.get(selected[0]);
        if (item)
            target = {
                kind: "module",
                id: item.id,
            };
    }
    const selectedModuleId = target?.kind === "module" ? target.id : undefined;
    const propertiesOpen = mode !== "closed";
    const toggleInspector = propertiesOpen ? closeInspector : showProperties;
    usePropertyAction(
        moduleCanvasId,
        target,
        showProperties,
        toggleInspector,
    );
    if (mode === "interfaces" && scope)
        target = {
            kind: "module",
            id: scope,
        };
    let notice;
    if (invalid) notice = <span role="alert">{text("invalid")}</span>;
    else if (!index.children.has(scope) && !diagram.connections.some((link) => link.scopeId === scope)) {
        notice = <span>{text("emptyScope")}</span>;
    }
    let inspector;
    if (propertiesOpen)
        inspector = (
            <Inspector
                panel={panel}
                target={target}
                diagram={diagram}
                onClose={closeInspector}
                onDelete={removeOne}
                onRemoveEdge={removeSelected}
            />
        );
    return (
        <div className="design-page">
            <Toolbar
                trail={trail}
                selectedModuleId={selectedModuleId}
                propertiesOpen={propertiesOpen}
                canDelete={selected.length > 0 || edge !== null}
                onEnter={enter}
                onAdd={add}
                onToggleProperties={toggleInspector}
                onInterfaces={editInterfaces}
                onDelete={removeSelected}
            />
            <div
                className="design-stage"
                ref={container}
            >
                <div
                    className="design-surface"
                    tabIndex={0}
                    onKeyDown={handleKey}
                    onPointerDownCapture={handleFocus}
                >
                    <Canvas
                        panel={panel}
                        scope={scope}
                        focus={focus}
                        onFocused={finishFocus}
                        index={index}
                        diagram={diagram}
                        selection={selection}
                        onEnter={enter}
                        onContextMenu={handleContextMenu}
                        onSelectEdge={handleSelectEdge}
                        onInspectEdge={inspectEdge}
                        onInterfaceClick={handleInterfaceClick}
                        onInterfaces={editInterfaces}
                        onFollow={followSelection}
                        onInvalid={setInvalid}
                    />
                </div>
                <div className="design-notice">{notice}</div>
                {inspector}
            </div>
        </div>
    );
}
