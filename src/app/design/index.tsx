// 注册设计活动、文档编辑菜单、快捷键及中英文文本。
import { Workflow } from "lucide-react";

import { registerTranslations } from "../../framework/i18n";
import {
    ContextMenu,
    Editor,
    registerMenu,
    registerStatus,
    registerTopActivity,
} from "../../workspace";
import { DiagramData } from "../share/document";

import DesignEditor from "./Editor";
import { editMenuItems } from "./editMenu";
import { moduleCanvasId } from "../share/editors";
import { Status } from "./Status";
import { Sidebar } from "./Sidebar";
import "./design.css";

export { useEditShortcuts } from "./editMenu";

registerTranslations({
    "zh-CN": {
        design: "设计",
        "design.edit": "编辑(E)",
        "design.undo": "撤销",
        "design.redo": "恢复",
        "design.cut": "剪切",
        "design.copy": "复制",
        "design.paste": "粘贴",
        "design.selectAll": "全选",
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
        "design.selectAll": "Select All",
        "design.noFile": "Open a document from the File menu to see its modules.",
        "design.empty": "This document has no modules.",
    },
});

registerMenu({
    title: "design.edit",
    items: editMenuItems,
});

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
    id: moduleCanvasId,
    view: <DesignEditor />,
});

// 只有成功新建或打开文档才激活画布。编辑、保存和另存为都沿用原编号。
let previousFileId = DiagramData.read()?.id;
DiagramData.subscribe(function activateCanvas() {
    const file = DiagramData.read();
    if (file?.id === previousFileId) return;
    previousFileId = file?.id;
    // 用文件快捷键切换文档时，旧画布的右键菜单可能仍在显示。
    ContextMenu.close();
    if (file) Editor.open(moduleCanvasId);
});

registerStatus({
    id: "design.status",
    view: <Status />,
});
