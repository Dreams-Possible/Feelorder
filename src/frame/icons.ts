import {
    CircleX,
    FlaskConical,
    GitBranch,
    RefreshCw,
    Settings,
    TriangleAlert,
} from "lucide-react";

// 框架统一按 Lucide 图标名提供活动栏和状态栏可使用的图标。
export const frameIcons = {
    "circle-x": CircleX,
    "flask-conical": FlaskConical,
    "git-branch": GitBranch,
    "refresh-cw": RefreshCw,
    settings: Settings,
    "triangle-alert": TriangleAlert,
};

// 活动栏只接受已登记的图标名称。
export type IconName = keyof typeof frameIcons;

// 区分状态栏文字中的合法图标标记和应保留的普通文本。
export function isIconName(name: string): name is IconName {
    return Object.prototype.hasOwnProperty.call(
        frameIcons,
        name,
    );
}
