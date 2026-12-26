// 两个画布使用同一个属性命令，当前编辑器提供单选目标和属性窗的开关方式。
import { createRef, useImperativeHandle } from "react";
import { Editor, FrontWindow, type MenuItem } from "../../../workspace";
import { DiagramData } from "../document";

interface PropertyTarget {
    kind: "module" | "edge" | "type" | "member";
    id: string;
}

const active = createRef<{
    editorId: string;
    fileId: number | undefined;
    target: PropertyTarget | null;
    open: () => void;
    toggle: () => void;
}>();

// 切换标签时后台画布仍挂载，只有前台画布能接收属性命令。
export function usePropertyAction(
    editorId: string,
    target: PropertyTarget | null,
    open: () => void,
    toggle: () => void,
) {
    const { activeEditorId } = Editor.useEditors();
    useImperativeHandle(activeEditorId === editorId ? active : null, () => ({
        editorId, fileId: DiagramData.read()?.id, target, open, toggle,
    }));
}

function currentAction() {
    const action = active.current;
    if (!action || action.editorId !== Editor.read().activeEditorId) return;
    if (action.fileId !== DiagramData.read()?.id || FrontWindow.read()) return;
    if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
    return action;
}

// 快捷键沿用当前画布的工具栏开关，右键菜单仍只打开指定目标。
export function toggleProperties() {
    currentAction()?.toggle();
}

// 右键可能先改变选区，执行菜单项时再核对最新选中对象及文档。
export function propertyItem(kind: PropertyTarget["kind"], id: string): MenuItem {
    const fileId = DiagramData.read()?.id;
    return {
        content: "property.properties",
        auxiliaryText: "Alt+Enter",
        onClick() {
            const action = currentAction();
            if (action?.fileId !== fileId || action?.target?.kind !== kind || action.target.id !== id) return;
            action.open();
        },
    };
}
