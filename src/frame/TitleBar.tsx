import { getCurrentWindow } from "@tauri-apps/api/window";
import "./TitleBar.css";

const MENUS = [
  "文件(F)",
  "编辑(E)",
  "选择(S)",
  "查看(V)",
  "帮助(H)",
];

// 窗口按钮图标：Windows 10 自带字体 Segoe MDL2 Assets 中的私有区码位。
// 这些字符在编辑器里通常不可见，由 .titlebar-icon 的字体在应用中渲染成图标。
const ICONS = {
  minimize: "", // ChromeMinimize
  maximize: "", // ChromeMaximize
  close: "", // ChromeClose
};

export function TitleBar() {
  const appWindow = getCurrentWindow();

  return (
    <div className="titlebar" data-tauri-drag-region>
      <nav className="titlebar-menus">
        {MENUS.map((label) => (
          <button type="button" className="titlebar-menu" key={label}>
            {label}
          </button>
        ))}
      </nav>
      <div className="titlebar-drag" data-tauri-drag-region />
      <div className="titlebar-controls">
        <button
          type="button"
          className="titlebar-control"
          aria-label="最小化"
          onClick={() => appWindow.minimize().catch(() => {})}
        >
          <span className="titlebar-icon" aria-hidden="true">
            {ICONS.minimize}
          </span>
        </button>
        <button
          type="button"
          className="titlebar-control"
          aria-label="最大化或还原"
          onClick={() => appWindow.toggleMaximize().catch(() => {})}
        >
          <span className="titlebar-icon" aria-hidden="true">
            {ICONS.maximize}
          </span>
        </button>
        <button
          type="button"
          className="titlebar-control titlebar-close"
          aria-label="关闭"
          onClick={() => appWindow.close().catch(() => {})}
        >
          <span className="titlebar-icon" aria-hidden="true">
            {ICONS.close}
          </span>
        </button>
      </div>
    </div>
  );
}
