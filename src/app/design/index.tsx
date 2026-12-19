// 注册设计活动入口及模块导航所用的中英文文本。
import { Workflow } from "lucide-react";

import { registerTranslations } from "../../framework/i18n";
import {
    registerEditor,
    registerStatus,
    registerTopActivity,
} from "../../workspace";

import Editor from "./Editor";
import { Status } from "./Status";
import { Sidebar } from "./Sidebar";
import "./design.css";

registerTranslations({
    "zh-CN": {
        design: "设计",
        "design.noFile": "从“文件”菜单打开文档，查看模块结构。",
        "design.empty": "当前文档没有模块。",
    },
    "en-US": {
        design: "Design",
        "design.noFile": "Open a document from the File menu to see its modules.",
        "design.empty": "This document has no modules.",
    },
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
registerEditor({
    id: "design.canvas",
    view: <Editor />,
});
registerStatus({
    id: "design.status",
    view: <Status />,
});
