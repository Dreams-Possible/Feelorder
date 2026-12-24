// 每份文件拥有独立的画布交互状态，页面卸载不释放工作区文档。
import {
    useCallback,
    useEffect,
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
import { createModule } from "./operations/create";
import { insertModule } from "./operations/edit";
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
import { useCommands } from "./useCommands";
import { canvasCommands, openCanvasMenu } from "./editMenu";
import { Toolbar } from "./Toolbar";
import { useDestination } from "./navigation";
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
    ] = useState<"closed" | "follow" | "interfaces" | "types">(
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
    const [
        focusId,
        setFocusId,
    ] = useState<string>();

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

    // 切换层级保留属性窗口的开关状态，不保留原层的选择。
    const enter = useCallback(
        (id: string) => {
            setFocusId("");
            selectModules([]);
            followSelection();
            setScope(id);
        },
        [
            selectModules,
            followSelection,
        ],
    );

    // 撤销或恢复后，在画布显示前修正已失效的层级、定位请求和选区。
    const previousIndex = useRef(index);
    useLayoutEffect(
        function reconcileView() {
            // 被移除的子图只能沿原文档的父链向上查找，直到仍存在的父层或根图。
            let nextScope = scope;
            while (nextScope && !index.byId.get(nextScope)?.subgraph) {
                nextScope = previousIndex.current.byId.get(nextScope)?.parentId ?? "";
            }
            if (nextScope !== scope) {
                enter(nextScope);
                return;
            }
            previousIndex.current = index;

            // 当前层仍在时保留视口和仍有效的选择，避免删除键作用于已消失的对象。
            if (focusId && index.byId.get(focusId)?.parentId !== scope) {
                setFocusId(undefined);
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
            focusId,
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
    const commands = useCommands(
        scope,
        index,
        selection,
        enter,
    );
    const destination = useDestination();
    // 定位完成就清除请求，后续普通操作不改变视口。
    const finishFocus = useCallback(
        () => {
            setFocusId(undefined);
        },
        [],
    );
    // 侧栏只发定位请求，画布在目标层同步后完成居中。
    useEffect(
        () => {
            if (!destination || destination.fileId !== props.fileId) {
                setFocusId("");
                return;
            }
            const module = DiagramData.read()?.data.modules.find((item) => {
                return item.id === destination.moduleId;
            });
            if (!module) {
                enter("");
                return;
            }
            enter(module.parentId);
            selectModules([module.id]);
            setFocusId(module.id);
        },
        [
            destination,
            props.fileId,
            enter,
            selectModules,
        ],
    );

    // 双击连线时同时打开属性窗口。
    function inspectEdge(id: string) {
        selectEdge(id);
        showProperties();
    }
    // 普通模块双击后显示该模块的属性。
    function inspectModule(id: string) {
        selectModules([id]);
        showProperties();
    }
    // 关闭面板保留当前选区。
    function closeInspector() {
        setMode("closed");
    }
    // 属性窗口显示单选目标。
    function showProperties() {
        setMode("follow");
    }
    // 类型目录属于整份文件。
    function editTypes() {
        setMode("types");
    }
    // 从子图内部编辑封装模块的输入和输出。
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
        const module = createModule(text("newModule"));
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
        if (placement.focus || !panel.current || flow.getZoom() < 1) setFocusId(id);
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
        commands.removeSelected();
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
    let group;
    let target: Target | null = null;
    if (edge !== null)
        target = {
            kind: "edge",
            id: edge,
        };
    if (selected.length === 1) {
        const item = index.byId.get(selected[0]);
        if (item?.subgraph) group = item;
        if (item)
            target = {
                kind: "module",
                id: item.id,
            };
    }
    const canInspect = target !== null;

    if (mode === "types") target = { kind: "types" };
    if (mode === "interfaces" && scope)
        target = {
            kind: "module",
            id: scope,
        };
    let notice;
    if (invalid) notice = <span role="alert">{text("invalid")}</span>;
    else if (!index.children.has(scope)) notice = <span>{text("emptyScope")}</span>;
    let inspector;
    if (mode !== "closed")
        inspector = (
            <Inspector
                panel={panel}
                target={target}
                diagram={diagram}
                onClose={closeInspector}
                onDelete={commands.removeOne}
                onRemoveEdge={commands.removeSelected}
            />
        );
    return (
        <div className="design-page">
            <Toolbar
                trail={trail}
                canWrap={commands.canWrap}
                group={group}
                canInspect={canInspect}
                canDelete={selected.length > 0 || edge !== null}
                onEnter={enter}
                onAdd={add}
                onProperties={showProperties}
                onTypes={editTypes}
                onWrap={commands.wrap}
                onUnwrap={commands.unwrap}
                onInterfaces={editInterfaces}
                onDelete={commands.removeSelected}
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
                        focusId={focusId}
                        onFocused={finishFocus}
                        index={index}
                        diagram={diagram}
                        selection={selection}
                        onEnter={enter}
                        onContextMenu={handleContextMenu}
                        onSelectEdge={handleSelectEdge}
                        onInspectEdge={inspectEdge}
                        onInspectModule={inspectModule}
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
