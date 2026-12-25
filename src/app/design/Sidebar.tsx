// 设计侧边栏随工作区文件切换，关闭文件后恢复打开提示。
import { useLayoutEffect } from "react";
import { Editor } from "../../workspace";
import { moduleCanvasId, typeCanvasId } from "../share/editors";
import { useI18n } from "../../framework/i18n";
import { DiagramData } from "../share/document";
import { ModuleTree } from "./ModuleTree";

// 按文件编号重建模块树，避免将上一个文件的折叠状态带入新文件。
export function Sidebar() {
    const { translate } = useI18n();
    const document = DiagramData.useDocument();

    // 从类型活动切回设计时恢复原画布，初次启动不抢占欢迎页。
    useLayoutEffect(() => {
        if (DiagramData.read() && Editor.read().activeEditorId === typeCanvasId) {
            Editor.open(moduleCanvasId);
        }
    }, []);

    let content;
    if (document) {
        content = (
            <ModuleTree
                key={document.id}
                fileId={document.id}
                name={document.name}
                modules={document.data.modules}
            />
        );
    } else {
        content = <p>{translate("design.noFile")}</p>;
    }

    return (
        <section className="design-sidebar">
            <h2>{translate("design")}</h2>
            {content}
        </section>
    );
}
