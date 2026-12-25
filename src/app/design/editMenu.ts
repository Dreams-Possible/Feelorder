// 设计画布的标题栏、快捷键和右键菜单共用编辑操作及生效条件。
import { createRef, useEffect } from "react";
import type { XYPosition } from "@xyflow/react";

import { useShortcut } from "../../framework/shortcut";
import { ContextMenu, Editor, FrontWindow, type MenuItem } from "../../workspace";
import { DiagramData } from "../share/document";
import { typeCanvasId } from "../share/editors";
import { propertyItem, toggleProperties } from "../share/properties/actions";
import { canvasId } from "./navigation";

// 当前画布在挂载时提供操作，关闭时由 React 释放引用。
interface CanvasCommands {
    fileId: number;
    scope: string;
    selected: string[];
    enter: (id: string) => void;
    cut: () => void;
    copy: () => void;
    paste: (position?: XYPosition) => void;
    selectAll: () => void;
}
export const canvasCommands = createRef<CanvasCommands>();

// 隐藏的编辑器仍然挂载，执行命令时重新检查活动标签、弹窗和文件编号。
function canEditDocument() {
    if (FrontWindow.read() || document.querySelector('dialog[open], [aria-modal="true"]')) return false;
    const { activeEditorId } = Editor.read();
    return (activeEditorId === canvasId || activeEditorId === typeCanvasId) && !!DiagramData.read();
}

function activeCanvas() {
    if (Editor.read().activeEditorId !== canvasId || !canEditDocument()) return;
    const current = canvasCommands.current;
    if (current && current.fileId === DiagramData.read()?.id) return current;
}

// 输入控件自行处理文字的全选、撤销、恢复和剪贴板操作。
export function isInputControl(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) target = document.activeElement;
    if (target instanceof HTMLElement && target.isContentEditable) return true;
    return target instanceof Element && !!target.closest("input, textarea, select");
}

function allowHistoryShortcut(event: KeyboardEvent) {
    return !isInputControl(event.target) && canEditDocument();
}

function allowEditShortcut(event: KeyboardEvent): boolean {
    return !isInputControl(event.target) && !!activeCanvas();
}

// 复选框、颜色选择器和下拉框没有可全选的文字，也不能让按键落到整个页面或背后的画布。
function allowSelectAll(event: KeyboardEvent): boolean {
    const target = event.target instanceof Element ? event.target : document.activeElement;
    if (target instanceof HTMLSelectElement ||
        (target instanceof HTMLInputElement && target.selectionStart === null)) {
        event.preventDefault();
        return false;
    }
    return !isInputControl(target);
}

const undo = {
    content: "design.undo",
    auxiliaryText: "Ctrl+Z",
    onClick() {
        if (canEditDocument()) DiagramData.undo();
    },
};
const redo = {
    content: "design.redo",
    auxiliaryText: "Ctrl+Y",
    onClick() {
        if (canEditDocument()) DiagramData.redo();
    },
};
const cut = {
    content: "design.cut",
    auxiliaryText: "Ctrl+X",
    onClick() {
        activeCanvas()?.cut();
    },
};
const copy = {
    content: "design.copy",
    auxiliaryText: "Ctrl+C",
    onClick() {
        activeCanvas()?.copy();
    },
};
const paste = {
    content: "design.paste",
    auxiliaryText: "Ctrl+V",
    onClick() {
        activeCanvas()?.paste();
    },
};
const selectAll = {
    content: "design.selectAll",
    auxiliaryText: "Ctrl+A",
    onClick() {
        activeCanvas()?.selectAll();
    },
};

export const editMenuItems: MenuItem[] = [undo, redo, cut, copy, paste, selectAll];

// 全选只对输入控件放行。欢迎页等非编辑区域也要阻止浏览器选中整个页面。
export function useEditShortcuts(): void {
    // 框架保留 Alt 组合键。在捕获阶段处理，避免 React Flow 把它当成普通回车改选节点。
    useEffect(() => {
        function inspect(event: KeyboardEvent) {
            if (event.key !== "Enter" || !event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return;
            if (event.defaultPrevented || event.isComposing || !canEditDocument()) return;
            // 属性字段内也可直接关闭浮窗，画布正文和其他输入区保留原生行为。
            const target = event.target instanceof Element ? event.target : document.activeElement;
            if (isInputControl(target) && !target?.closest(".property-window")) return;
            event.preventDefault();
            event.stopPropagation();
            // 菜单的首项可能是“进入模块”，不能让组合键触发它的默认回车操作。
            if (event.repeat || document.querySelector('[role="menu"]:not(.workspace-context-menu), .design-dropdown')) return;
            ContextMenu.close();
            toggleProperties();
        }
        window.addEventListener("keydown", inspect, true);
        return () => window.removeEventListener("keydown", inspect, true);
    }, []);

    useShortcut(undo.auxiliaryText, undo.onClick, allowHistoryShortcut);
    useShortcut(redo.auxiliaryText, redo.onClick, allowHistoryShortcut);
    useShortcut(cut.auxiliaryText, cut.onClick, allowEditShortcut);
    useShortcut(copy.auxiliaryText, copy.onClick, allowEditShortcut);
    useShortcut(paste.auxiliaryText, paste.onClick, allowEditShortcut);
    useShortcut(selectAll.auxiliaryText, selectAll.onClick, allowSelectAll);
}

// 右键菜单用窗口坐标定位，粘贴保留打开菜单时换算好的画布坐标。
export function openCanvasMenu(
    point: Pick<MouseEvent, "clientX" | "clientY">,
    position: XYPosition,
    targets?: string[],
) {
    const current = activeCanvas();
    if (!current) return;
    const { fileId, scope } = current;
    const items: MenuItem[] = targets ? [cut, copy, paste] : [paste, selectAll];
    if (targets?.length === 1) {
        items.unshift({
            content: "design.enterModule",
            onClick: () => current.enter(targets[0]),
        });
        items.push(propertyItem("module", targets[0]));
    }
    ContextMenu.open(point, items.map((item) => ({
        ...item,
        onClick(translate) {
            // 选区或文件改变后，旧菜单不能剪切新的目标。
            const canvas = activeCanvas();
            if (!canvas || canvas.fileId !== fileId || canvas.scope !== scope) return;
            if (targets && canvas.selected !== targets) return;
            if (item === paste) canvas.paste(position);
            else item.onClick(translate);
        },
    })));
}
