# Feelorder

Feelorder 是一个系统逻辑契约文档的可视化桌面编辑器。用户通过模块、端口、连接和属性编辑管理系统结构，编辑结果遵循项目定义的文档格式。

技术栈：Tauri 2 + React + TypeScript + React Flow；Rust 负责本地文件读写与桌面端能力。

## 安装依赖

首次启动开发环境或构建安装包前，在项目根目录运行：

```bash
npm install
```

## 开发运行

```bash
npm run tauri dev
```

启动带桌面窗口的开发环境。

## 构建安装包

```bash
npm run tauri build
```

构建完成后，安装包位于 `src-tauri/target/release/bundle/`。

## 文档

项目设计文档见 [docs/](docs/README.md)。
