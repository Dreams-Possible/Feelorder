// 两个画布使用同一个属性命令，当前编辑器提供单选目标和属性窗的开关方式。
import { createRef, useImperativeHandle } from "react";
import { Editor, FrontWindow, type MenuItem } from "../../../workspace";
import { DiagramData } from "../document";

interface PropertyTarget {
    kind: "module" | "edge" | "type";
    id: string;
}

const active = createRef<{
    editorId: string;
    fileId: number | undefined;
    target: PropertyTarget | null;
    open: () => void;
    close?: () => void;
}>();

// 切换标签时后台画布仍挂载，只有前台画布能接收属性命令。
export function usePropertyAction(
    editorId: string,
    target: PropertyTarget | null,
    open: () => void,
    close?: () => void,
) {
    const { activeEditorId } = Editor.useEditors();
    useImperativeHandle(activeEditorId === editorId ? active : null, () => ({
        editorId, fileId: DiagramData.read()?.id, target, open, close,
    }));
}

function currentAction() {
    const action = active.current;
    if (!action || action.editorId !== Editor.read().activeEditorId) return;
    if (action.fileId !== DiagramData.read()?.id || FrontWindow.read()) return;
    if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
    return action;
}

// 只在窗口可见时注册关闭操作。即使清空了选区，仍能关闭属性窗或接口编辑窗。
export function toggleProperties() {
    const action = currentAction();
    if (action?.close) action.close();
    else if (action?.target) action.open();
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
