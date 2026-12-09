import type { ComponentType } from "react";

import type { ActivityBarItem } from "./workspace/activity-bar/activity-bar";
import type { StatusBarItem } from "./status-bar/status-bar";

// 描述可挂载到侧栏或编辑区的独立程序视图。
export interface ProgramView {
    id: string;
    label: string;
    view: ComponentType;
}

// 按渲染区域组织工作区内的注册结果。
export interface WorkspaceContributions {
    activityBarItems: readonly ActivityBarItem[];
    primarySidebarViews: readonly ProgramView[];
    secondarySidebarViews: readonly ProgramView[];
    frontScreenItems: readonly ProgramView[];
}

// 框架启动所需的全部内置程序注册结果。
export interface ProgramContributions {
    workspace: WorkspaceContributions;
    statusBarItems: readonly StatusBarItem[];
}

// 创建启动时使用的注册表；同一区域按 ID 更新条目并保留注册顺序。
export function createProgramRegistry() {
    const activityBarItems = new Map<
        string,
        ActivityBarItem
    >();
    const primarySidebarViews = new Map<
        string,
        ProgramView
    >();
    const secondarySidebarViews = new Map<
        string,
        ProgramView
    >();
    const statusBarItems = new Map<
        string,
        StatusBarItem
    >();
    const frontScreenItems = new Map<string, ProgramView>();

    // 注册活动栏入口及其视图目标。
    function registerActivityBarItem(item: ActivityBarItem) {
        activityBarItems.set(
            item.id,
            item,
        );
    }

    // 注册可以由活动栏打开的主侧栏视图。
    function registerPrimarySidebarView(view: ProgramView) {
        primarySidebarViews.set(
            view.id,
            view,
        );
    }

    // 注册可以在辅助侧栏中独立切换的视图。
    function registerSecondarySidebarView(view: ProgramView) {
        secondarySidebarViews.set(
            view.id,
            view,
        );
    }

    // 注册可由活动栏底部入口打开的前置弹窗。
    function registerFrontScreenItem(view: ProgramView) {
        frontScreenItems.set(
            view.id,
            view,
        );
    }

    // 注册状态栏条目及其对齐位置。
    function registerStatusBarItem(item: StatusBarItem) {
        statusBarItems.set(
            item.id,
            item,
        );
    }

    // 校验入口引用，再生成供框架渲染使用的有序清单。
    function getContributions(): ProgramContributions {
        for (const item of activityBarItems.values()) {
            if (item.align === "top" && !primarySidebarViews.has(item.primarySidebarViewId)) {
                throw new Error(`活动栏入口 ${item.id} 引用了未注册的主侧栏视图 ${item.primarySidebarViewId}`);
            }
            if (item.align === "bottom" && !frontScreenItems.has(item.frontScreenItemId)) {
                throw new Error(`活动栏入口 ${item.id} 引用了未注册的前置弹窗 ${item.frontScreenItemId}`);
            }
        }

        return {
            workspace: {
                activityBarItems: Array.from(activityBarItems.values()),
                primarySidebarViews: Array.from(primarySidebarViews.values()),
                secondarySidebarViews: Array.from(secondarySidebarViews.values()),
                frontScreenItems: Array.from(frontScreenItems.values()),
            },
            statusBarItems: Array.from(statusBarItems.values()),
        };
    }

    return {
        registerActivityBarItem,
        registerPrimarySidebarView,
        registerSecondarySidebarView,
        registerFrontScreenItem,
        registerStatusBarItem,
        getContributions,
    };
}
