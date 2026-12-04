import type { ReactNode } from "react";

export interface ActivityBarItem {
    id: string;
    align: "top" | "bottom";
    content: ReactNode;
}

const items: ActivityBarItem[] = [];

// 活动栏采用注册式：内置程序启动时注册条目。
// top 组从上到下排列，bottom 组从下到上排列。
// 当前没有任何内置程序注册，因此活动栏保持为空。
export function registerActivityBarItem(item: ActivityBarItem) {
    items.push(item);
}

export function getActivityBarItems(): readonly ActivityBarItem[] {
    return items;
}
