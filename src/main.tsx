import React from "react";
import ReactDOM from "react-dom/client";

import {
  initializeTheme,
  ThemeProvider,
} from "./theme";
import App from "./App";

// 挂载界面前应用已保存的外观。
const initialTheme = initializeTheme();

// 使用入口 HTML 提供的根节点挂载 React 应用。
const rootElement = document.getElementById("root") as HTMLElement;
const root = ReactDOM.createRoot(rootElement);

root.render(
  <React.StrictMode>
    <ThemeProvider initialTheme={initialTheme}>
      <App />
    </ThemeProvider>
  </React.StrictMode>,
);
