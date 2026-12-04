// 定义状态栏条目的位置、可包含图标的文字，以及可选的点击操作。
export interface StatusBarItem {
    id: string;
    align: "left" | "right";
    text: string;
    onClick?: () => void;
}
