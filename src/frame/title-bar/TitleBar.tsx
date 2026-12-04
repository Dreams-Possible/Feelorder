import { getCurrentWindow } from "@tauri-apps/api/window";

import "./TitleBar.css";

// 按标题栏的显示顺序列出菜单入口。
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

// 标题栏展示菜单入口，并通过 Tauri 控制当前窗口。
export function TitleBar() {
  const appWindow = getCurrentWindow();

  // 为每个菜单名称生成一个标题栏按钮。
  function renderMenuButton(label: string) {
    return (
      <button
        type="button"
        className="titlebar-menu"
        key={label}
      >
        {label}
      </button>
    );
  }

  // 窗口操作失败时保持当前界面，沿用现有的错误处理行为。
  function ignoreWindowActionError() {}

  // 最小化当前窗口。
  function handleMinimize() {
    appWindow
      .minimize()
      .catch(ignoreWindowActionError);
  }

  // 根据当前窗口状态切换最大化或还原。
  function handleToggleMaximize() {
    appWindow
      .toggleMaximize()
      .catch(ignoreWindowActionError);
  }

  // 请求关闭当前窗口。
  function handleClose() {
    appWindow
      .close()
      .catch(ignoreWindowActionError);
  }

  const menuButtons = MENUS.map(renderMenuButton);

  return (
    <div
      className="titlebar"
      data-tauri-drag-region
    >
      <nav className="titlebar-menus">{menuButtons}</nav>
      <div
        className="titlebar-drag"
        data-tauri-drag-region
      />
      <div className="titlebar-controls">
        <button
          type="button"
          className="titlebar-control"
          aria-label="最小化"
          onClick={handleMinimize}
        >
          <span
            className="titlebar-icon"
            aria-hidden="true"
          >
            {ICONS.minimize}
          </span>
        </button>
        <button
          type="button"
          className="titlebar-control"
          aria-label="最大化或还原"
          onClick={handleToggleMaximize}
        >
          <span
            className="titlebar-icon"
            aria-hidden="true"
          >
            {ICONS.maximize}
          </span>
        </button>
        <button
          type="button"
          className="titlebar-control titlebar-close"
          aria-label="关闭"
          onClick={handleClose}
        >
          <span
            className="titlebar-icon"
            aria-hidden="true"
          >
            {ICONS.close}
          </span>
        </button>
      </div>
    </div>
  );
}
