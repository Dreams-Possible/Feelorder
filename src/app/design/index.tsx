// 注册设计活动、文档编辑菜单、快捷键及中英文文本。
import { Workflow } from "lucide-react";

import { registerTranslations } from "../../framework/i18n";
import { useShortcut } from "../../framework/shortcut";
import {
    registerEditor,
    registerMenu,
    registerStatus,
    registerTopActivity,
} from "../../workspace";
import { DiagramData } from "../share/document";

import Editor from "./Editor";
import { Status } from "./Status";
import { Sidebar } from "./Sidebar";
import "./design.css";

registerTranslations({
    "zh-CN": {
        design: "设计",
        "design.edit": "编辑(E)",
        "design.undo": "撤销",
        "design.redo": "恢复",
        "design.noFile": "从“文件”菜单打开文档，查看模块结构。",
        "design.empty": "当前文档没有模块。",
    },
    "en-US": {
        design: "Design",
        "design.edit": "Edit",
        "design.undo": "Undo",
        "design.redo": "Redo",
        "design.noFile": "Open a document from the File menu to see its modules.",
        "design.empty": "This document has no modules.",
    },
});

// 菜单提示和按键绑定共用组合键，文档历史独立于当前打开的编辑器标签。
const editShortcuts = {
    undo: "Ctrl+Z",
    redo: "Ctrl+Y",
};

// JSON 草稿弹窗和工作区前置窗口打开时，不能修改背后的文档。
function canEditDocument(): boolean {
    if (document.querySelector('dialog[open], [aria-modal="true"]')) return false;
    return DiagramData.read() !== null;
}

// 在框架拦截按键前放行文本控件，原生撤销用尽时也不转交文档历史。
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
    ],
});

// 在应用挂载时统一注册一次，让侧边栏和画布共用文档快捷键。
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
registerEditor({
    id: "design.canvas",
    view: <Editor />,
});
registerStatus({
    id: "design.status",
    view: <Status />,
});
