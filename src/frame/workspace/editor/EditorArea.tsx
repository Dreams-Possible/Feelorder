import { X } from "lucide-react";

import { useI18n } from "../../../i18n";
import { Container } from "../../Container";
import type { ProgramView } from "../../program";
import { EDITOR_TAB_CLOSE_ICON_SIZE } from "../../sizes";
import { useEditors } from "./EditorProvider";
import "./EditorArea.css";

// 显示已打开的标签，切换时保留每个视图的组件状态。
export function EditorArea() {
    // 随当前语言更新框架区域的无障碍文案。
    const { translate } = useI18n();
    const {
        openEditors,
        activeEditorId,
        openEditor,
        closeEditor,
    } = useEditors();

    // 为一个编辑器提供切换和关闭两个独立按钮。
    function renderTab(editor: ProgramView) {
        const isActive = activeEditorId === editor.id;
        const closeLabel = translate(
            "frame.editor.close",
            { name: editor.label },
        );

        // 打开已经存在的编辑器会激活对应标签。
        function handleSelect() {
            openEditor(editor);
        }

        // 关闭此标签，交由工作区决定接下来显示的内容。
        function handleClose() {
            closeEditor(editor.id);
        }

        return (
            <div
                key={editor.id}
                className="workspace-tab editor-tab"
                data-active={isActive}
            >
                <button
                    type="button"
                    className="editor-tab-label"
                    aria-pressed={isActive}
                    onClick={handleSelect}
                >
                    {editor.label}
                </button>
                <button
                    type="button"
                    className="editor-tab-close"
                    aria-label={closeLabel}
                    onClick={handleClose}
                >
                    <X
                        size={EDITOR_TAB_CLOSE_ICON_SIZE}
                        aria-hidden="true"
                    />
                </button>
            </div>
        );
    }

    // 隐藏未激活的视图，组件实例会一直保留到标签关闭。
    function renderView(editor: ProgramView) {
        const EditorView = editor.view;
        const isHidden = activeEditorId !== editor.id;

        return (
            <div
                key={editor.id}
                className="editor-view"
                hidden={isHidden}
            >
                <EditorView />
            </div>
        );
    }

    let tabBar = null;
    if (openEditors.length > 0) {
        const tabs = openEditors.map(renderTab);
        tabBar = (
            <div
                className="workspace-tabs"
                role="group"
                aria-label={translate("frame.editor.tabs")}
            >
                {tabs}
            </div>
        );
    }
    const views = openEditors.map(renderView);

    return (
        <Container
            as="main"
            name={translate("frame.editor.name")}
            className="editor"
        >
            {tabBar}
            {views}
        </Container>
    );
}
