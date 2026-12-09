import { getCurrentWindow } from "@tauri-apps/api/window";

import { useI18n } from "../../i18n";

import { WindowControlIcon } from "./WindowControlIcon";
import "./TitleBar.css";

// 按标题栏的显示顺序列出菜单入口。
const MENUS = [
  "frame.titleBar.menu.file",
  "frame.titleBar.menu.edit",
  "frame.titleBar.menu.selection",
  "frame.titleBar.menu.view",
  "frame.titleBar.menu.help",
] as const;

// 标题栏展示菜单入口，并通过 Tauri 控制当前窗口。
export function TitleBar() {
  const { translate } = useI18n();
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

  const menuLabels = MENUS.map(translateMenuLabel);
  const menuButtons = menuLabels.map(renderMenuButton);

  // 根据当前语言解析菜单文案。
  function translateMenuLabel(key: (typeof MENUS)[number]) {
    return translate(key);
  }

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
          aria-label={translate("frame.titleBar.minimize")}
          onClick={handleMinimize}
        >
          <WindowControlIcon kind="minimize" />
        </button>
        <button
          type="button"
          className="titlebar-control"
          aria-label={translate("frame.titleBar.maximize")}
          onClick={handleToggleMaximize}
        >
          <WindowControlIcon kind="maximize" />
        </button>
        <button
          type="button"
          className="titlebar-control titlebar-close"
          aria-label={translate("frame.titleBar.close")}
          onClick={handleClose}
        >
          <WindowControlIcon kind="close" />
        </button>
      </div>
    </div>
  );
}
