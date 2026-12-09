import { useState } from "react";

import type { ProgramView } from "../../program";
import type { PrimarySidebarItem } from "../activity-bar/activity-bar";

// 记录当前入口和主侧栏的显隐，让折叠操作保留选择。
interface PrimarySidebarState {
    activeItemId: string | null;
    isOpen: boolean;
}

// 管理活动栏选择和主侧栏显隐，并解析对应的注册视图。
export function usePrimarySidebar(
    items: readonly PrimarySidebarItem[],
    views: readonly ProgramView[],
) {
    // 只有顶部入口参与主侧栏选择。
    const defaultItem = items[0];

    const [
        sidebarState,
        setSidebarState,
    ] = useState<PrimarySidebarState>(
        {
            activeItemId: defaultItem?.id ?? null,
            isOpen: defaultItem !== undefined,
        },
    );
    const {
        activeItemId,
        isOpen,
    } = sidebarState;
    const activeItem = items.find((item) => item.id === activeItemId);
    const activeViewId = activeItem?.primarySidebarViewId;
    const activeView = views.find((view) => view.id === activeViewId);

    // 点击其他入口会切换并展开；点击当前入口会切换侧栏的显隐。
    function toggleItem(itemId: string) {
        // 以 React 提供的最新状态判断是否应收起当前视图。
        function getNextState(currentState: PrimarySidebarState): PrimarySidebarState {
            let nextIsOpen = true;
            if (
                currentState.activeItemId === itemId
                && currentState.isOpen
            ) {
                nextIsOpen = false;
            }

            return {
                activeItemId: itemId,
                isOpen: nextIsOpen,
            };
        }

        setSidebarState(getNextState);
    }

    // 拖动分隔条仅更新显隐，已选中的入口仍指向原来的视图。
    function updateVisibility(isVisible: boolean) {
        // 保留原入口；尚未选择入口时没有可恢复的视图。
        function getNextState(currentState: PrimarySidebarState): PrimarySidebarState {
            if (
                currentState.activeItemId === null
                || currentState.isOpen === isVisible
            ) {
                return currentState;
            }

            return {
                activeItemId: currentState.activeItemId,
                isOpen: isVisible,
            };
        }

        setSidebarState(getNextState);
    }

    return {
        activeItemId,
        activeView,
        isOpen,
        toggleItem,
        updateVisibility,
    };
}
