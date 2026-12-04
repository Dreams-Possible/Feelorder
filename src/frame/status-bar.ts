import type { ReactNode } from "react";

export interface StatusBarItem {
    id: string;
    align: "left" | "right";
    content: ReactNode;
}

const items: StatusBarItem[] = [];

// 状态栏采用注册式：内置程序启动时注册条目。
// 左侧条目作用于整个工作区，右侧条目作用于当前活动文件。
// 当前没有任何内置程序注册，因此状态栏保持为空。
export function registerStatusBarItem(item: StatusBarItem) {
    items.push(item);
}

export function getStatusBarItems(): readonly StatusBarItem[] {
    return items;
}
