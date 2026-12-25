// 类型管理拥有独立活动和编辑器，端口与类型编辑都读写同一份工作区文档。
import { Shapes } from "lucide-react";
import { Editor, registerStatus, registerTopActivity } from "../../workspace";
import { typeCanvasId } from "../share/editors";
import { DiagramData } from "../share/document";
import { TypeEditor } from "./Editor";
import { TypeSidebar } from "./Sidebar";
import { useTypeText } from "./messages";
import "./types.css";

function TypeStatus() {
    const { activeEditorId } = Editor.useEditors();
    const file = DiagramData.useDocument();
    const text = useTypeText();
    if (activeEditorId !== typeCanvasId || !file) return null;
    const { types } = file.data;
    const top = types.filter((item) => !item.parentId).length;
    return <span>{types.length} {text("total")} · {top} {text("top")}</span>;
}

registerTopActivity({
    id: "types",
    icon: <Shapes size={20} aria-hidden />,
    sidebar: <TypeSidebar />,
});

Editor.register({ id: typeCanvasId, view: <TypeEditor /> });
registerStatus({ id: "types.status", view: <TypeStatus /> });
