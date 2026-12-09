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
    "circle-x": CircleX, // 圆形叉号，用于关闭、取消或表示错误。
    "flask-conical": FlaskConical, // 烧瓶，用于实验性功能；当前是测试程序的活动栏入口。
    "git-branch": GitBranch, // 分支符号，用于版本分支或代码分支。
    "refresh-cw": RefreshCw, // 顺时针箭头，用于刷新或重新加载。
    "settings": Settings, // 齿轮，用于设置；当前是设置程序的活动栏入口。
    "triangle-alert": TriangleAlert, // 三角形感叹号，用于警告或需要注意的状态。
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
