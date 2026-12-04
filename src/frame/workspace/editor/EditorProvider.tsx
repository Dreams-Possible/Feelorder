import {
    createContext,
    useContext,
    useState,
} from "react";
import type { ReactNode } from "react";

import type { ProgramView } from "../../program";

// 保存当前打开的编辑器及正在显示的编辑器标识。
interface EditorState {
    openEditors: readonly ProgramView[];
    activeEditorId: string | null;
}

// 让程序请求打开编辑器，让编辑区读取和更新标签。
interface EditorContextValue extends EditorState {
    openEditor: (editor: ProgramView) => void;
    closeEditor: (editorId: string) => void;
}

// 同一工作区内的程序共用一份编辑器状态。
const EditorContext = createContext<EditorContextValue | null>(null);

// 读取所在工作区提供的编辑器操作和状态。
export function useEditors() {
    const editors = useContext(EditorContext);
    if (editors === null) {
        throw new Error("编辑器操作只能在工作区中使用。");
    }

    return editors;
}

// 负责打开、激活和关闭工作区里的编辑器标签。
export function EditorProvider({ children }: { children: ReactNode }) {
    const [
        state,
        setState,
    ] = useState<EditorState>(
        {
            openEditors: [],
            activeEditorId: null,
        },
    );

    // 同一标识只打开一次，再次请求时激活现有标签。
    function openEditor(editor: ProgramView) {
        // 从 React 提供的最新列表判断请求是否已有对应标签。
        function updateOpenEditors(current: EditorState): EditorState {
            if (current.activeEditorId === editor.id) {
                return current;
            }

            const existingEditor = current.openEditors.find((item) => item.id === editor.id);
            let openEditors = current.openEditors;
            if (existingEditor === undefined) {
                openEditors = [
                    ...openEditors,
                    editor,
                ];
            }

            return {
                openEditors,
                activeEditorId: editor.id,
            };
        }

        setState(updateOpenEditors);
    }

    // 关闭指定标签，关闭当前标签时优先显示右边相邻的一项。
    function closeEditor(editorId: string) {
        // 用关闭前的索引寻找删除后接替当前位置的标签。
        function updateOpenEditors(current: EditorState): EditorState {
            const closedIndex = current.openEditors.findIndex((item) => item.id === editorId);
            if (closedIndex === -1) {
                return current;
            }

            const openEditors = current.openEditors.filter((item) => item.id !== editorId);
            let activeEditorId = current.activeEditorId;
            if (activeEditorId === editorId) {
                const adjacentEditor = openEditors[closedIndex] ?? openEditors[closedIndex - 1];
                activeEditorId = adjacentEditor?.id ?? null;
            }

            return {
                openEditors,
                activeEditorId,
            };
        }

        setState(updateOpenEditors);
    }

    const editors = {
        openEditors: state.openEditors,
        activeEditorId: state.activeEditorId,
        openEditor,
        closeEditor,
    };

    return <EditorContext.Provider value={editors}>{children}</EditorContext.Provider>;
}
