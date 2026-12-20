//! 让用户通过系统对话框选择要打开的文档或另存为的位置。

use std::path::PathBuf;

use tauri_plugin_dialog::FilePath;

// 取得用户选中的文件路径，取消对话框时返回空。
fn into_path(file_path: Option<FilePath>) -> Result<Option<PathBuf>, String> {
    let Some(file_path) = file_path else {
        return Ok(None);
    };
    let path = file_path.into_path().map_err(|error| error.to_string())?;
    Ok(Some(path))
}

// 弹出打开对话框，让用户选择 Feelorder 文档。
pub fn pick_open(app: &tauri::AppHandle) -> Result<Option<PathBuf>, String> {
    let selected = tauri_plugin_dialog::DialogExt::dialog(app)
        .file()
        .add_filter("Feelorder 文档", &["feelorder"])
        .blocking_pick_file();
    into_path(selected)
}

// 让用户选择另存为的位置，默认文件名为 untitled.feelorder，未填写后缀时补上 .feelorder。
pub fn pick_save(app: &tauri::AppHandle) -> Result<Option<PathBuf>, String> {
    let selected = tauri_plugin_dialog::DialogExt::dialog(app)
        .file()
        .add_filter("Feelorder 文档", &["feelorder"])
        .set_file_name("untitled.feelorder")
        .blocking_save_file();
    let Some(mut path) = into_path(selected)? else {
        return Ok(None);
    };
    if path.extension().is_none() {
        path.set_extension("feelorder");
    }
    Ok(Some(path))
}
