// 系统文件对话框接口。
// 后端封装官方 dialog 插件，前端通过 IPC 调用，不直接依赖插件包。
// 公共命令：dialog_pick_open / dialog_pick_save / dialog_pick_folder。

use tauri_plugin_dialog::{DialogExt, FilePath};

// 将插件返回的路径转成字符串；用户取消对话框时返回 None。
fn into_optional_string(file_path: Option<FilePath>) -> Option<String> {
    file_path.map(|path| path.to_string())
}

// 弹出系统“打开文件”对话框，返回选中文件的路径。
#[tauri::command]
pub async fn dialog_pick_open(app: tauri::AppHandle) -> Option<String> {
    let file_path = app
        .dialog()
        .file()
        .add_filter("Feelorder 文档", &["feelorder"])
        .blocking_pick_file();
    into_optional_string(file_path)
}

// 弹出系统“保存文件”对话框，返回用户选定的保存路径。
#[tauri::command]
pub async fn dialog_pick_save(app: tauri::AppHandle) -> Option<String> {
    let file_path = app
        .dialog()
        .file()
        .add_filter("Feelorder 文档", &["feelorder"])
        .set_file_name("untitled.feelorder")
        .blocking_save_file();
    into_optional_string(file_path)
}

// 弹出系统“选择文件夹”对话框，返回选中目录的路径。
#[tauri::command]
pub async fn dialog_pick_folder(app: tauri::AppHandle) -> Option<String> {
    let folder_path = app.dialog().file().blocking_pick_folder();
    into_optional_string(folder_path)
}
