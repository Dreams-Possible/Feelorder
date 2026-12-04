import type { CSSProperties } from "react";

// VS Code layoutService.ts 的 FLOATING_PANEL_MARGIN，用于普通浮动布局的窗格外沿。
const FLOATING_EDGE_MARGIN = 4;

// VS Code activitybarPart.ts 的 FLOATING_LANE，给活动栏两侧的边框和留白预留空间。
const ACTIVITY_BAR_LANE = 8;

// VS Code activitybarPart.ts 的 FLOATING_ACTIVITYBAR_WIDTH，表示图标按钮列的宽度。
const ACTIVITY_BAR_BUTTON_WIDTH = 36;

// 组合按钮列、两侧预留空间和左侧外边距，得到 Allotment 中的活动栏宽度。
export const ACTIVITY_BAR_PANE_WIDTH = ACTIVITY_BAR_BUTTON_WIDTH + ACTIVITY_BAR_LANE + FLOATING_EDGE_MARGIN;

// VS Code activitybarPart.ts 的 ICON_SIZE，适用于普通密度活动栏。
export const ACTIVITY_BAR_ICON_SIZE = 24;

// 保留 Feelorder 的 Lucide 图标描边宽度。
export const ACTIVITY_BAR_ICON_STROKE_WIDTH = 1.5;

// 跟随状态栏文字字号缩放行内图标。
export const STATUS_BAR_ICON_SIZE = "1em";

// 编辑标签的关闭图标跟随标签文字字号。
export const EDITOR_TAB_CLOSE_ICON_SIZE = "1em";

// VS Code sidebarPart.ts 和 auxiliaryBarPart.ts 的 minimumWidth。
export const SIDEBAR_MIN_WIDTH = 170;

// VS Code statusbarPart.ts 的 HEIGHT 加上普通浮动布局的 FLOATING_BOTTOM_PADDING。
export const STATUS_BAR_HEIGHT = 22 + 6;

// 把同时用于 Allotment 和 CSS 的尺寸传给框架样式，保证两处从同一个值计算。
export const floatingLayoutStyle: CSSProperties & {
    "--floating-edge-margin": string;
    "--activity-bar-lane": string;
} = {
    "--floating-edge-margin": `${FLOATING_EDGE_MARGIN}px`,
    "--activity-bar-lane": `${ACTIVITY_BAR_LANE}px`,
};

// VS Code layout.ts 在普通工作区为两侧栏使用同一初始宽度公式。
export function getSidebarInitialWidth(workspaceWidth: number) {
    return Math.min(
        300,
        workspaceWidth / 4,
    );
}
