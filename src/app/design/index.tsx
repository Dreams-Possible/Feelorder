// 注册设计活动、文档编辑菜单、快捷键及中英文文本。
import { createRef } from "react";
import { Workflow } from "lucide-react";

import { registerTranslations } from "../../framework/i18n";
import { useShortcut } from "../../framework/shortcut";
import {
    Editor,
    FrontWindow,
    registerMenu,
    registerStatus,
    registerTopActivity,
} from "../../workspace";
import { DiagramData } from "../share/document";

import DesignEditor, { type ClipboardCommands } from "./Editor";
import { canvasId } from "./navigation";
import { Status } from "./Status";
import { Sidebar } from "./Sidebar";
import "./design.css";

registerTranslations({
    "zh-CN": {
        design: "设计",
        "design.edit": "编辑(E)",
        "design.undo": "撤销",
        "design.redo": "恢复",
        "design.cut": "剪切",
        "design.copy": "复制",
        "design.paste": "粘贴",
        "design.noFile": "从“文件”菜单打开文档，查看模块结构。",
        "design.empty": "当前文档没有模块。",
    },
    "en-US": {
        design: "Design",
        "design.edit": "Edit",
        "design.undo": "Undo",
        "design.redo": "Redo",
        "design.cut": "Cut",
        "design.copy": "Copy",
        "design.paste": "Paste",
        "design.noFile": "Open a document from the File menu to see its modules.",
        "design.empty": "This document has no modules.",
    },
});

// 菜单提示和按键绑定共用组合键，文档历史独立于当前打开的编辑器标签。
const editShortcuts = {
    undo: "Ctrl+Z",
    redo: "Ctrl+Y",
    cut: "Ctrl+X",
    copy: "Ctrl+C",
    paste: "Ctrl+V",
};
const clipboardRef = createRef<ClipboardCommands>();

// 菜单与快捷键都只操作当前设计画布，前置窗口和 JSON 弹窗保留自己的输入行为。
function canEditDocument(): boolean {
    if (Editor.read().activeEditorId !== canvasId || FrontWindow.read()) return false;
    if (document.querySelector('dialog[open], [aria-modal="true"]')) return false;
    return DiagramData.read() !== null;
}

// 输入控件自行处理文字的撤销、恢复和剪贴板操作。
function allowEditShortcut(event: KeyboardEvent): boolean {
    let target = event.target;
    if (!(target instanceof Element)) target = document.activeElement;
    if (target instanceof HTMLElement && target.isContentEditable) return false;
    if (target instanceof Element && target.closest("input, textarea, select")) return false;
    return canEditDocument();
}

// 菜单展开后文档可能已经切换，执行时由当前文档判断能否撤销。
function handleUndo(): void {
    if (!canEditDocument()) return;
    DiagramData.undo();
}

// 恢复前重新检查操作环境，文档层负责判断当前还有没有可恢复的版本。
function handleRedo(): void {
    if (!canEditDocument()) return;
    DiagramData.redo();
}

// 文档可以在菜单展开后切换，执行时再读取当前画布。
function handleCut(): void {
    if (canEditDocument()) clipboardRef.current?.cut();
}

function handleCopy(): void {
    if (canEditDocument()) clipboardRef.current?.copy();
}

function handlePaste(): void {
    if (canEditDocument()) clipboardRef.current?.paste();
}

registerMenu({
    title: "design.edit",
    items: [
        {
            content: "design.undo",
            auxiliaryText: editShortcuts.undo,
            onClick: handleUndo,
        },
        {
            content: "design.redo",
            auxiliaryText: editShortcuts.redo,
            onClick: handleRedo,
        },
        {
            content: "design.cut",
            auxiliaryText: editShortcuts.cut,
            onClick: handleCut,
        },
        {
            content: "design.copy",
            auxiliaryText: editShortcuts.copy,
            onClick: handleCopy,
        },
        {
            content: "design.paste",
            auxiliaryText: editShortcuts.paste,
            onClick: handlePaste,
        },
    ],
});

// 应用挂载时注册一次，每次按键时检查当前活动编辑器。
export function useEditShortcuts(): void {
    useShortcut(
        editShortcuts.undo,
        handleUndo,
        allowEditShortcut,
    );
    useShortcut(
        editShortcuts.redo,
        handleRedo,
        allowEditShortcut,
    );
    useShortcut(
        editShortcuts.cut,
        handleCut,
        allowEditShortcut,
    );
    useShortcut(
        editShortcuts.copy,
        handleCopy,
        allowEditShortcut,
    );
    useShortcut(
        editShortcuts.paste,
        handlePaste,
        allowEditShortcut,
    );
}

registerTopActivity({
    id: "design",
    icon: (
        <Workflow
            size={20}
            aria-hidden={true}
        />
    ),
    sidebar: <Sidebar />,
});

// 设计页面与文档统计独立注册，关闭页面不会释放文件。
Editor.register({
    id: canvasId,
    view: <DesignEditor clipboardRef={clipboardRef} />,
});

// 只有成功新建或打开文档才激活画布。编辑、保存和另存为都沿用原编号。
let previousFileId = DiagramData.read()?.id;
DiagramData.subscribe(function activateCanvas() {
    const file = DiagramData.read();
    if (file?.id === previousFileId) return;
    previousFileId = file?.id;
    if (file) Editor.open(canvasId);
});

registerStatus({
    id: "design.status",
    view: <Status />,
});
