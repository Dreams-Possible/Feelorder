// 通用文件读写接口，用于打开和保存用户文档（例如 .feelorder 文件）。
// 命令按调用方给出的路径工作，允许访问应用数据目录之外的用户文件。
// 公共命令：file_read / file_write。

use std::path::Path;

// 读取指定路径文件的原始字节。
#[tauri::command]
pub fn file_read(path: String) -> Result<Vec<u8>, String> {
    std::fs::read(&path).map_err(|error| format!("读取文件失败: {error}"))
}

// 将原始字节写入指定路径文件，自动创建父目录。
#[tauri::command]
pub fn file_write(path: String, data: Vec<u8>) -> Result<(), String> {
    let target = Path::new(&path);
    if let Some(parent) = target.parent() {
        std::fs::create_dir_all(parent).map_err(|error| format!("无法创建父目录: {error}"))?;
    }
    std::fs::write(target, data).map_err(|error| format!("写入文件失败: {error}"))
}
