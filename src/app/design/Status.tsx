// 状态栏只展示当前文件、修改标记和图的规模。
import { DiagramData } from "../share/document";

import { useDesignText } from "./messages";

export function Status() {
    const file = DiagramData.useDocument();
    const text = useDesignText();
    if (!file) return null;
    let marker = "";
    if (file.modified) marker = " ●";
    return (
        <span>
            {file.name}
            {marker} · {file.data.modules.length} {text("modules")} ·{" "}
            {file.data.connections.length} {text("links")}
        </span>
    );
}
