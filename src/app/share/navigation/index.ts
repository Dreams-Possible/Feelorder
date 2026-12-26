// 树、搜索和端口都只指定文档对象。各画布自行决定切换哪一层和如何移动视口。
import { useEffect, useEffectEvent, useLayoutEffect, useSyncExternalStore } from "react";
import { Editor, FrontWindow } from "../../../workspace";
import { DiagramData } from "../document";
import { moduleCanvasId, typeCanvasId } from "../editors";

export type DesignTarget =
    | { kind: "module"; id: string; contentOffset?: number }
    | { kind: "port"; moduleId: string; id: string }
    | { kind: "connection"; id: string };

// 成员没有独立编号。所属类型和声明下标共同确定这一次引用。
export type Destination =
    | DesignTarget
    | { kind: "type"; id: string }
    | { kind: "member"; typeId: string; index: number };

interface Request {
    fileId: number;
    editorId: string;
    target: Destination;
}

let pending: Request | undefined;
const listeners = new Set<() => void>();

function subscribe(notify: () => void) {
    listeners.add(notify);
    return () => listeners.delete(notify);
}

function publish(request?: Request) {
    pending = request;
    for (const notify of listeners) notify();
}

// 只激活编辑器，保留左侧活动和搜索结果。空编号用于返回对应画布的根层。
export function navigate(target: Destination, fileId?: number) {
    const file = DiagramData.read();
    if (!file || (fileId !== undefined && file.id !== fileId)) return;
    const editorId = target.kind === "type" || target.kind === "member" ? typeCanvasId : moduleCanvasId;
    Editor.open(editorId);
    publish({ fileId: file.id, editorId, target });
}

// 先保留请求，等目标画布挂载后再处理一次。编辑、撤销和重新打开标签不会重放旧请求。
export function useNavigation(editorId: string, locate: (target: Destination) => void) {
    const request = useSyncExternalStore(subscribe, () => pending?.editorId === editorId ? pending : undefined);
    const apply = useEffectEvent(locate);
    useLayoutEffect(() => {
        if (!request || pending !== request) return;
        publish();
        if (request.fileId === DiagramData.read()?.id && Editor.read().activeEditorId === editorId) {
            apply(request.target);
        }
    }, [editorId, request]);
}

// Esc 按包含关系逐级返回。捕获阶段处理，避免 React Flow 同时取消选中。
export function useParentShortcut(editorId: string, scope: string, goUp: () => void) {
    const back = useEffectEvent(goUp);
    useEffect(() => {
        if (!scope) return;
        function handleEscape(event: KeyboardEvent) {
            if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
            if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
            if (Editor.read().activeEditorId !== editorId || FrontWindow.read()) return;

            // 输入、弹窗、菜单和正在进行的画布手势优先处理 Esc。
            const target = event.target instanceof Element ? event.target : document.activeElement;
            if (target?.closest('input, textarea, select, [contenteditable="true"], .property-window')) return;
            if (document.querySelector('dialog[open], [aria-modal="true"], [role="menu"], .design-dropdown')) return;
            if (document.querySelector('.workspace-editor-view:not([inert]) :is(.dragging, .react-flow__connection, .react-flow__selection)')) return;

            event.preventDefault();
            event.stopPropagation();
            if (!event.repeat) back();
        }
        window.addEventListener("keydown", handleEscape, true);
        return () => window.removeEventListener("keydown", handleEscape, true);
    }, [editorId, scope]);
}
