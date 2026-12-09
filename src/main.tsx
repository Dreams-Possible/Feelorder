import React from "react";
import ReactDOM from "react-dom/client";

import { ThemeProvider } from "./theme";
import App from "./App";

// 使用入口 HTML 提供的根节点挂载 React 应用。
const rootElement = document.getElementById("root") as HTMLElement;
const root = ReactDOM.createRoot(rootElement);

root.render(
  <React.StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </React.StrictMode>,
);
