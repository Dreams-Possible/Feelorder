// 浏览器前端启动入口。
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

// 挂载编辑器；StrictMode 帮助在开发时发现不安全的副作用。
ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
