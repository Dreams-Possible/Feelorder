// 工作区显示文件名、路径和修改标记，设计模块只补充图的规模。
import { Editor } from "../../workspace";
import { typeCanvasId } from "../share/editors";
import { DiagramData } from "../share/document";

import { useDesignText } from "./messages";

export function Status() {
    const file = DiagramData.useDocument();
    const text = useDesignText();
    const { activeEditorId } = Editor.useEditors();
    if (!file || activeEditorId === typeCanvasId) return null;
    return (
        <span>
            {file.data.modules.length} {text("modules")} ·{" "}
            {file.data.connections.length} {text("links")}
        </span>
    );
}
