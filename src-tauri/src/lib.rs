// 声明子模块
mod app_store;
mod dialog;
mod file_io;

// 如果是移动端，添加移动端入口属性
#[cfg_attr(mobile, tauri::mobile_entry_point)]

// 定义一个公开的、无参数、无有效返回值的函数
pub fn run() {

    // 创建默认的 Tauri 构建器
    tauri::Builder::default()

        // 初始化并注册 dialog 插件
        .plugin(tauri_plugin_dialog::init())

        // 初始化并注册 opener 插件
        .plugin(tauri_plugin_opener::init())

        // 使用宏生成并注册 IPC 命令处理器
        .invoke_handler(tauri::generate_handler![
            app_store::app_store_read,
            app_store::app_store_write,
            app_store::app_store_list,
            app_store::app_store_delete,
            dialog::dialog_pick_open,
            dialog::dialog_pick_save,
            dialog::dialog_pick_folder,
            file_io::file_read,
            file_io::file_write,
        ])

        // 生成应用上下文，启动应用事件循环
        .run(tauri::generate_context!())

        // 检查 Result，发生错误时触发 panic
        .expect("error while running tauri application");
}