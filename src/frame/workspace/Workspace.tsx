import {
    Allotment,
    LayoutPriority,
} from "allotment";
import "allotment/dist/style.css";
import { useState } from "react";

import {
    ACTIVITY_BAR_PANE_WIDTH,
    getSidebarInitialWidth,
    SIDEBAR_MIN_WIDTH,
} from "../sizes";
import type { WorkspaceContributions } from "../program";
import type { ActivityBarItem } from "./activity-bar/activity-bar";
import { ActivityBar } from "./activity-bar/ActivityBar";
import { EditorArea } from "./editor/EditorArea";
import { PrimarySidebar } from "./sidebars/PrimarySidebar";
import { SecondarySidebar } from "./sidebars/SecondarySidebar";
import { usePrimarySidebar } from "./sidebars/usePrimarySidebar";

import { FrontScreenItem } from "./FrontScreenItem";
import "./Workspace.css";
import "./WorkspaceTabs.css";

// 主侧栏在 Allotment 子窗格中的索引，位于活动栏之后。
const PRIMARY_SIDEBAR_PANE_INDEX = 1;
// 辅助侧栏位于编辑器之后，拖动显隐时独立更新。
const SECONDARY_SIDEBAR_PANE_INDEX = 3;

// 编排工作区窗格，并将分隔条事件转交给对应区域。
export function Workspace({ contributions }: { contributions: WorkspaceContributions }) {
    const {
        activityBarItems,
        primarySidebarViews,
        secondarySidebarViews,
        frontScreenItems,
    } = contributions;
    const primarySidebarItems = activityBarItems.filter((item) => item.align === "top");
    const {
        activeItemId,
        activeView,
        isOpen: isPrimarySidebarOpen,
        toggleItem,
        updateVisibility: updatePrimarySidebarVisibility,
    } = usePrimarySidebar(
        primarySidebarItems,
        primarySidebarViews,
    );
    const [
        isSecondarySidebarOpen,
        setIsSecondarySidebarOpen,
    ] = useState(true);
    const [
        frontScreenItemId,
        setFrontScreenItemId,
    ] = useState<string | null>(null);

    // 底部入口打开前置弹窗，顶部入口控制主侧栏。
    function handleActivitySelect(item: ActivityBarItem) {
        switch (item.align) {
            case "top":
                toggleItem(item.id);
                return;
            case "bottom":
                setFrontScreenItemId(item.frontScreenItemId);
                return;
        }
    }

    // 关闭前置弹窗，恢复后台工作区操作。
    function handleFrontScreenClose() {
        setFrontScreenItemId(null);
    }

    const frontScreenItem = frontScreenItems.find((view) => view.id === frontScreenItemId);
    let frontScreen = null;
    if (frontScreenItem !== undefined) {
        frontScreen = (
            <FrontScreenItem
                view={frontScreenItem}
                onClose={handleFrontScreenClose}
            />
        );
    }

    // 两侧栏只在启动时计算偏好宽度，之后由分隔条保留用户调整的尺寸。
    const [sidebarInitialWidth] = useState(getInitialWidth);

    // 工作区横向铺满窗口，使用视口宽度计算 VS Code 的启动尺寸。
    function getInitialWidth() {
        return getSidebarInitialWidth(window.innerWidth);
    }

    const isPrimarySidebarVisible = isPrimarySidebarOpen
        && activeView !== undefined;
    const isSecondarySidebarVisible = isSecondarySidebarOpen
        && secondarySidebarViews.length > 0;

    // 同步两个侧栏的拖动显隐，保留各自已选中的视图。
    function handlePaneVisibleChange(
        paneIndex: number,
        isVisible: boolean,
    ) {
        if (paneIndex === PRIMARY_SIDEBAR_PANE_INDEX) {
            updatePrimarySidebarVisibility(isVisible);
        }

        if (
            paneIndex === SECONDARY_SIDEBAR_PANE_INDEX
            && secondarySidebarViews.length > 0
        ) {
            setIsSecondarySidebarOpen(isVisible);
        }
    }

    return (
        <div
            className="workspace"
            data-primary-sidebar-open={isPrimarySidebarVisible}
            data-secondary-sidebar-open={isSecondarySidebarVisible}
        >
            <Allotment
                className="workspace-split"
                proportionalLayout={false}
                onVisibleChange={handlePaneVisibleChange}
            >
                {/* 活动栏使用固定宽度，注册条目按 top/bottom 分组。 */}
                <Allotment.Pane
                    className="workspace-pane workspace-activity-pane"
                    preferredSize={ACTIVITY_BAR_PANE_WIDTH}
                    minSize={ACTIVITY_BAR_PANE_WIDTH}
                    maxSize={ACTIVITY_BAR_PANE_WIDTH}
                >
                    <ActivityBar
                        items={activityBarItems}
                        activeId={activeItemId}
                        onSelect={handleActivitySelect}
                    />
                </Allotment.Pane>

                {/* 主侧边栏：呈现活动栏选中的视图 */}
                <Allotment.Pane
                    className="workspace-pane workspace-primary-pane"
                    visible={isPrimarySidebarVisible}
                    preferredSize={sidebarInitialWidth}
                    minSize={SIDEBAR_MIN_WIDTH}
                    priority={LayoutPriority.Low}
                    snap={true}
                >
                    <PrimarySidebar view={activeView} />
                </Allotment.Pane>

                {/* 编辑器：优先吸收剩余空间 */}
                <Allotment.Pane
                    className="workspace-pane workspace-editor-pane"
                    priority={LayoutPriority.High}
                >
                    <EditorArea />
                </Allotment.Pane>

                {/* 辅助侧边栏：仅在有注册内容时显示 */}
                <Allotment.Pane
                    className="workspace-pane workspace-secondary-pane"
                    visible={isSecondarySidebarVisible}
                    preferredSize={sidebarInitialWidth}
                    minSize={SIDEBAR_MIN_WIDTH}
                    priority={LayoutPriority.Low}
                    snap={true}
                >
                    <SecondarySidebar views={secondarySidebarViews} />
                </Allotment.Pane>
            </Allotment>
            {frontScreen}
        </div>
    );
}
