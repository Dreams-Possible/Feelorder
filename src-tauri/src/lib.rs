// 桌面边界集中注册：前端通过命令使用存储服务及系统对话框。
mod document;
mod storage;
use serde_json::Value;
use storage::{Result, Storage};
use tauri::{Manager, State};
use tauri_plugin_dialog::DialogExt;

// 未保存确认及错误报告复用原生消息框，文案来自配置资源。
#[tauri::command]
async fn confirm_discard(app: tauri::AppHandle) -> Result<bool> {
    tauri::async_runtime::spawn_blocking(move || {
        let config = app.state::<Storage>().settings(None)?;
        Ok(app
            .dialog()
            .message(
                config["dialogs"]["discard"]
                    .as_str()
                    .ok_or("dialogs.discard 需要字符串")?,
            )
            .title(
                config["dialogs"]["title"]
                    .as_str()
                    .ok_or("dialogs.title 需要字符串")?,
            )
            .buttons(tauri_plugin_dialog::MessageDialogButtons::OkCancel)
            .blocking_show())
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
async fn show_error(app: tauri::AppHandle, message: String) -> Result<()> {
    tauri::async_runtime::spawn_blocking(move || {
        let storage = app.state::<Storage>();
        // 日志不可用时仍显示原始错误，避免日志故障遮蔽用户需要处理的原因。
        if let Err(error) = storage.record("frontend", "error", &message) {
            eprintln!("日志写入失败：{error}");
        }
        app.dialog()
            .message(message)
            .kind(tauri_plugin_dialog::MessageDialogKind::Error)
            .blocking_show();
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn settings_read(storage: State<Storage>) -> Result<Value> {
    storage.settings(None)
}
#[tauri::command]
fn settings_update(storage: State<Storage>, patch: Value) -> Result<Value> {
    storage.settings(Some(patch))
}
#[tauri::command]
fn log_frontend(storage: State<Storage>, level: String, message: String) -> Result<()> {
    storage.record("frontend", &level, &message)
}

// 原生对话框在线程池等待，避免阻塞桌面事件循环。
#[tauri::command]
async fn document_open(app: tauri::AppHandle, example: bool) -> Result<Option<Value>> {
    tauri::async_runtime::spawn_blocking(move || {
        let storage = app.state::<Storage>();
        let config = storage.settings(None)?;
        if example {
            return storage
                .open(
                    storage.resources.join(
                        config["document"]["example"]
                            .as_str()
                            .ok_or("example 需要字符串")?,
                    ),
                    true,
                )
                .map(Some);
        }
        let selected = app
            .dialog()
            .file()
            .add_filter(
                config["document"]["filterName"]
                    .as_str()
                    .ok_or("filterName 需要字符串")?,
                &[config["document"]["extension"]
                    .as_str()
                    .ok_or("extension 需要字符串")?],
            )
            .blocking_pick_file();
        match selected {
            Some(path) => storage
                .open(path.into_path().map_err(|e| e.to_string())?, false)
                .map(Some),
            None => Ok(None),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn document_save(
    app: tauri::AppHandle,
    document: Value,
    save_as: bool,
) -> Result<Option<Value>> {
    tauri::async_runtime::spawn_blocking(move || {
        let storage = app.state::<Storage>();
        let existing = storage
            .opened
            .lock()
            .map_err(|e| e.to_string())?
            .as_ref()
            .map(|(p, _)| p.clone());
        let path = if save_as || existing.is_none() {
            let config = storage.settings(None)?;
            let extension = config["document"]["extension"]
                .as_str()
                .ok_or("extension 需要字符串")?;
            let selected = app
                .dialog()
                .file()
                .add_filter(
                    config["document"]["filterName"]
                        .as_str()
                        .ok_or("filterName 需要字符串")?,
                    &[extension],
                )
                .blocking_save_file();
            match selected {
                Some(path) => {
                    let mut path = path.into_path().map_err(|e| e.to_string())?;
                    if path.extension().is_none() {
                        path.set_extension(extension);
                    }
                    path
                }
                None => return Ok(None),
            }
        } else {
            existing.unwrap()
        };
        storage.save(path, document).map(Some)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            app.manage(Storage::new(app.handle()).map_err(std::io::Error::other)?);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            settings_read,
            settings_update,
            log_frontend,
            document_open,
            document_save,
            confirm_discard,
            show_error
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
