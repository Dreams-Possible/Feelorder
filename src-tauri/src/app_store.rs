// 应用自身配置文件的存储接口。
// 所有路径都限定在应用数据根目录内，防止读写逃逸到其他位置。
// 公共命令：app_store_read / app_store_write / app_store_list / app_store_delete。

use std::path::{Component, Path, PathBuf};

use tauri::Manager;

// 获取应用数据根目录，并在不存在时创建。
fn resolve_root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let root = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("无法获取应用数据目录: {error}"))?;
    std::fs::create_dir_all(&root).map_err(|error| format!("无法创建应用数据目录: {error}"))?;
    Ok(root)
}

// 将调用方给出的相对路径解析到根目录内，拒绝绝对路径、父目录和根标记。
fn resolve_relative(root: &Path, relative_path: &str) -> Result<PathBuf, String> {
    let candidate = Path::new(relative_path);
    if candidate.is_absolute() {
        return Err("路径必须是相对路径".to_string());
    }

    // 逐段拼接只允许普通目录名，借此阻止通过 .. 逃出根目录。
    let mut resolved = root.to_path_buf();
    for component in candidate.components() {
        match component {
            Component::Normal(part) => resolved.push(part),
            Component::CurDir => {}
            _ => return Err("路径不能包含父目录或根目录标记".to_string()),
        }
    }
    Ok(resolved)
}

// 递归收集目录下的所有文件，结果使用相对根目录的路径。
fn collect_files(base: &Path, current: &Path, files: &mut Vec<String>) -> Result<(), String> {
    let entries = std::fs::read_dir(current).map_err(|error| format!("读取目录失败: {error}"))?;
    for entry in entries {
        let entry = entry.map_err(|error| format!("读取目录项失败: {error}"))?;
        let path = entry.path();
        if path.is_dir() {
            collect_files(base, &path, files)?;
        } else {
            let relative = path
                .strip_prefix(base)
                .map_err(|error| format!("计算相对路径失败: {error}"))?;
            // 先按系统规则拆成路径组件，再用正斜杠拼接。
            let parts: Vec<String> = relative
                .components()
                .map(|component| component.as_os_str().to_string_lossy().into_owned())
                .collect();
            files.push(parts.join("/"));
        }
    }
    Ok(())
}

// 读取应用数据根目录下的 UTF-8 文本文件。
#[tauri::command]
pub fn app_store_read(app: tauri::AppHandle, relative_path: String) -> Result<String, String> {
    let root = resolve_root(&app)?;
    let path = resolve_relative(&root, &relative_path)?;
    std::fs::read_to_string(&path).map_err(|error| format!("读取文件失败: {error}"))
}

// 写入应用数据根目录下的 UTF-8 文本文件，自动创建父目录。
#[tauri::command]
pub fn app_store_write(
    app: tauri::AppHandle,
    relative_path: String,
    contents: String,
) -> Result<(), String> {
    let root = resolve_root(&app)?;
    let path = resolve_relative(&root, &relative_path)?;
    if path == root {
        return Err("写入路径不能是根目录".to_string());
    }

    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|error| format!("无法创建父目录: {error}"))?;
    }
    std::fs::write(&path, contents).map_err(|error| format!("写入文件失败: {error}"))
}

// 列出应用数据根目录下指定目录中的所有文件，返回相对路径并排序。
#[tauri::command]
pub fn app_store_list(app: tauri::AppHandle, relative_dir: String) -> Result<Vec<String>, String> {
    let root = resolve_root(&app)?;
    let directory = resolve_relative(&root, &relative_dir)?;
    if !directory.is_dir() {
        return Err("目标目录不存在".to_string());
    }

    let mut files = Vec::new();
    collect_files(&root, &directory, &mut files)?;
    files.sort();
    Ok(files)
}

// 删除应用数据根目录下的文件或目录，目录会连同内容一起删除。
#[tauri::command]
pub fn app_store_delete(app: tauri::AppHandle, relative_path: String) -> Result<(), String> {
    let root = resolve_root(&app)?;
    let path = resolve_relative(&root, &relative_path)?;
    // 根目录本身不允许删除，避免误清空全部应用数据。
    if path == root {
        return Err("不能删除应用数据根目录".to_string());
    }

    let metadata = std::fs::metadata(&path).map_err(|error| format!("目标不存在: {error}"))?;
    if metadata.is_dir() {
        std::fs::remove_dir_all(&path).map_err(|error| format!("删除目录失败: {error}"))?;
    } else {
        std::fs::remove_file(&path).map_err(|error| format!("删除文件失败: {error}"))?;
    }
    Ok(())
}
