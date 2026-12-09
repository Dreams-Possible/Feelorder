import { useEditors } from "../../frame/workspace/editor/EditorProvider";
import type { ProgramView } from "../../frame/program";
import type { StatusBarItem } from "../../frame/status-bar/status-bar";
import type { ActivityBarItem } from "../../frame/workspace/activity-bar/activity-bar";

import { useI18n } from "../../i18n";
import { useTheme } from "../../theme";

// 在测试程序侧栏提供编辑器入口和界面切换验证。
function TestPrimarySidebarView() {
    const { openEditor } = useEditors();
    const { language, setLanguage, translate } = useI18n();
    const { theme, setTheme } = useTheme();

    // 请求打开测试视图，保留其他已经打开的编辑器。
    function handleOpenEditorA() {
        openEditor(editorViewA);
    }

    // 从同一个程序打开具有独立 ID 的第二个编辑视图。
    function handleOpenEditorB() {
        openEditor(editorViewB);
    }

    // 调用应用的主题服务验证深浅切换。
    function toggleTheme() {
        switch (theme) {
            case "dark":
                setTheme("light");
                return;
            case "light":
                setTheme("dark");
                return;
        }
    }

    // 调用应用的 i18n 服务验证中英文切换。
    function toggleLanguage() {
        switch (language) {
            case "zh-CN":
                setLanguage("en-US");
                return;
            case "en-US":
                setLanguage("zh-CN");
                return;
        }
    }

    return (
        <>
            <span>{translate("program.test.sidebar")}</span>
            <button
                type="button"
                className="program-open-editor"
                onClick={handleOpenEditorA}
            >
                {translate("program.test.openA")}
            </button>
            <button
                type="button"
                className="program-open-editor"
                onClick={handleOpenEditorB}
            >
                {translate("program.test.openB")}
            </button>
            <button
                type="button"
                className="program-open-editor"
                onClick={toggleTheme}
            >
                {translate("program.test.theme")}
            </button>
            <button
                type="button"
                className="program-open-editor"
                onClick={toggleLanguage}
            >
                {translate("program.test.language")}
            </button>
        </>
    );
}

// 在编辑区显示可与设置编辑器同时打开的测试内容。
function TestEditorViewA() {
    const { translate } = useI18n();
    return <span>{translate("program.test.editorA")}</span>;
}

// 展示测试程序第二个标签的独立内容。
function TestEditorViewB() {
    const { translate } = useI18n();
    return <span>{translate("program.test.editorB")}</span>;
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
const editorViewA: ProgramView = {
    id: "system.test-program.editor-a",
    label: "Demo A",
    view: TestEditorViewA,
};

// 使用独立 ID，让第二个标签与第一项共存。
const editorViewB: ProgramView = {
    id: "system.test-program.editor-b",
    label: "Demo B",
    view: TestEditorViewB,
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

// 在控制台确认对齐测试按钮收到了点击。
function handleStatusBarClick() {
    console.log("点击了对齐测试状态栏按钮");
}

// 用同一段文字对照不同形状的图标，便于比较它们的垂直位置。
const statusBarItem: StatusBarItem = {
    id: "system.test-program.status-icons",
    align: "left",
    text: [
        "$(settings) 对齐测试",
        "$(circle-x) 对齐测试",
        "$(triangle-alert) 对齐测试",
        "$(git-branch) 对齐测试",
        "$(refresh-cw) 对齐测试",
        "$(flask-conical) 对齐测试",
    ].join(" | "),
    onClick: handleStatusBarClick,
};

// 由内置程序入口将这些声明注册到对应区域。
export const testProgram = {
    activityBarItem,
    primarySidebarView,
    secondarySidebarView,
    statusBarItem,
};
