import type { IconName } from "../../icons";

// 定义活动栏入口及它要打开的主侧栏视图。
export interface ActivityBarItem {
    id: string;
    align: "top" | "bottom";
    label: string;
    icon: IconName;
    primarySidebarViewId: string;
}
