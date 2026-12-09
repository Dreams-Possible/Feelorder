// 窗口控制按钮图标。
// 三个图形共用 10×10 视框和 1px 描边，视框尺寸与 --window-button-icon-size 一致，保证视觉尺寸相同。
import type { ReactNode } from "react";

// 窗口控制按钮的图标类型。
export type WindowControlKind = "minimize" | "maximize" | "close";

// 按 Chromium 1× 窗口符号的 10px 尺寸铺满视框：横线 10px、方框和叉约 10px。
const CONTROL_SHAPES: Record<WindowControlKind, ReactNode> = {
  minimize: <path d="M0 5h10" />,
  maximize: <rect x="0.5" y="0.5" width="9" height="9" />,
  close: <path d="M0.5 0.5l9 9M9.5 0.5l-9 9" />,
};

// 描述窗口控制图标组件接收的属性。
interface WindowControlIconProps {
  kind: WindowControlKind;
}

// 渲染一个窗口控制图标，统一描边颜色、线宽和辅助技术可见性。
export function WindowControlIcon({ kind }: WindowControlIconProps) {
  return (
    <svg
      className="titlebar-icon"
      viewBox="0 0 10 10"
      fill="none"
      stroke="currentColor"
      strokeWidth={1}
      aria-hidden="true"
    >
      {CONTROL_SHAPES[kind]}
    </svg>
  );
}
