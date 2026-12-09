import type { IconName } from "../../icons";

// 顶部入口和底部入口共用的显示信息。
interface ActivityBarEntry {
    id: string;
    label: string;
    icon: IconName;
}

// 顶部入口打开主侧栏视图。
export interface PrimarySidebarItem extends ActivityBarEntry {
    align: "top";
    primarySidebarViewId: string;
}

// 底部入口打开独立前置弹窗。
interface FrontScreenActivityItem extends ActivityBarEntry {
    align: "bottom";
    frontScreenItemId: string;
}

// 通过入口位置区分两种视图目标。
export type ActivityBarItem = PrimarySidebarItem | FrontScreenActivityItem;
