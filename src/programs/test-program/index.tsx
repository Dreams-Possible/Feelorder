import { useEditors } from "../../frame/workspace/editor/EditorProvider";
import type { ProgramView } from "../../frame/program";
import type { ActivityBarItem } from "../../frame/workspace/activity-bar/activity-bar";

// 在测试程序侧栏提供打开独立编辑器的入口。
function TestPrimarySidebarView() {
    const { openEditor } = useEditors();

    // 请求打开测试视图，保留其他已经打开的编辑器。
    function handleOpenEditor() {
        openEditor(editorView);
    }

    return (
        <>
            <span>测试程序 · 主侧边栏</span>
            <button
                type="button"
                className="program-open-editor"
                onClick={handleOpenEditor}
            >
                在编辑区打开
            </button>
        </>
    );
}

// 在编辑区显示可与设置编辑器同时打开的测试内容。
function TestEditorView() {
    return <span>测试程序 · 编辑器</span>;
}

// 在辅助侧栏显示与主侧栏切换无关的测试内容。
function TestSecondarySidebarView() {
    return <span>测试程序 · 辅助侧边栏</span>;
}

// 声明测试程序的主侧栏视图。
const primarySidebarView: ProgramView = {
    id: "system.test-program.primary",
    label: "测试程序",
    view: TestPrimarySidebarView,
};

// 描述测试程序按需打开的编辑器视图。
const editorView: ProgramView = {
    id: "system.test-program.editor",
    label: "测试程序",
    view: TestEditorView,
};

// 将烧瓶入口放在活动栏顶部，并关联测试程序的主侧栏视图。
const activityBarItem: ActivityBarItem = {
    id: "system.test-program",
    align: "top",
    label: "测试程序",
    icon: "flask-conical",
    primarySidebarViewId: primarySidebarView.id,
};

// 声明辅助侧栏中的第二个测试入口，供框架切换。
const secondarySidebarView: ProgramView = {
    id: "system.test-program.secondary",
    label: "测试程序",
    view: TestSecondarySidebarView,
};

// 由内置程序入口将这些声明注册到对应区域。
export const testProgram = {
    activityBarItem,
    primarySidebarView,
    secondarySidebarView,
};
