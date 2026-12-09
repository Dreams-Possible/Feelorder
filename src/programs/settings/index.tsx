import { useEditors } from "../../frame/workspace/editor/EditorProvider";
import type { ProgramView } from "../../frame/program";
import type { StatusBarItem } from "../../frame/status-bar/status-bar";
import type { ActivityBarItem } from "../../frame/workspace/activity-bar/activity-bar";
import { useI18n } from "../../i18n";

// 在设置弹窗提供打开设置编辑器的入口。
function SettingsFrontScreenItem() {
    const { openEditor } = useEditors();
    const { translate } = useI18n();

    // 把设置视图交给框架打开或激活。
    function handleOpenEditor() {
        openEditor(editorView);
    }

    return (
        <form method="dialog">
            <h2>{translate("program.settings.title")}</h2>
            <button
                type="submit"
                className="program-open-editor"
                onClick={handleOpenEditor}
            >
                {translate("program.settings.openEditor")}
            </button>
        </form>
    );
}

// 在编辑区展示设置程序提供的测试内容。
function SettingsEditorView() {
    return <span>设置测试 · 编辑器</span>;
}

// 在辅助侧栏展示设置程序提供的独立视图。
function SettingsSecondarySidebarView() {
    return <span>设置测试 · 辅助侧边栏</span>;
}

// 声明设置程序在活动栏底部打开的前置弹窗。
const frontScreenItem: ProgramView = {
    id: "system.settings.front-screen",
    label: "设置",
    view: SettingsFrontScreenItem,
};

// 将设置入口放在活动栏底部，通过 ID 关联弹窗。
const activityBarItem: ActivityBarItem = {
    id: "system.settings",
    align: "bottom",
    label: "设置",
    icon: "settings",
    frontScreenItemId: frontScreenItem.id,
};

// 描述设置程序按需打开的编辑器视图。
const editorView: ProgramView = {
    id: "system.settings.editor",
    label: "设置",
    view: SettingsEditorView,
};

// 声明设置程序在辅助侧栏的切换入口和内容。
const secondarySidebarView: ProgramView = {
    id: "system.settings.secondary",
    label: "设置",
    view: SettingsSecondarySidebarView,
};

// 从控制台确认设置条目收到了点击事件。
function handleStatusBarClick() {
    console.log("点击了设置测试状态栏按钮");
}

// 在状态栏左侧展示带图标的设置测试按钮。
const statusBarItem: StatusBarItem = {
    id: "system.settings.status",
    align: "left",
    text: "$(settings) 设置测试",
    onClick: handleStatusBarClick,
};

// 将设置模块在各个区域提供的测试内容集中在一处。
export const settings = {
    activityBarItem,
    frontScreenItem,
    secondarySidebarView,
    statusBarItem,
};
