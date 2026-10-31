// 本机存储：配置跨实例加锁，写入采用临时文件替换，日志按启动独立。
use crate::document;
use serde_json::{Value, json};
use std::{
    fs::{self, File, OpenOptions},
    io::Write,
    path::{Path, PathBuf},
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager};
pub type Result<T> = std::result::Result<T, String>;
pub struct Storage {
    pub root: PathBuf,
    pub resources: PathBuf,
    pub log: Mutex<File>,
    pub opened: Mutex<Option<(PathBuf, Vec<u8>)>>,
}

#[cfg(test)]
mod tests {
    use super::*;
    // 旧配置补齐声明时保持用户值、额外字段和数组内设置身份。
    #[test]
    fn config_merge_is_lossless() {
        let mut local = json!({"values":{"theme":"dark","legacy":true},"sections":[{"id":"appearance","custom":1}]});
        let defaults = json!({"values":{"theme":"system","resizeStyle":"edges"},"sections":[{"id":"appearance","label":"外观"},{"id":"display"}]});
        fill_missing(&mut local, &defaults);
        assert_eq!(local["values"]["theme"], "dark");
        assert_eq!(local["values"]["legacy"], true);
        assert_eq!(local["values"]["resizeStyle"], "edges");
        assert_eq!(local["sections"][0]["custom"], 1);
        assert_eq!(local["sections"][0]["label"], "外观");
        assert_eq!(local["sections"][1]["id"], "display");
    }
    #[test]
    fn failed_write_preserves_original() {
        let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../temp/backend-tests");
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("atomic.json");
        fs::write(&path, "original").unwrap();
        assert!(replace(&path, |_| Err("write failed".into())).is_err());
        assert_eq!(fs::read_to_string(&path).unwrap(), "original");
        replace(&path, |mut file| {
            file.write_all(b"updated").map_err(|e| e.to_string())
        })
        .unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "updated");
    }
}
fn stamp() -> String {
    format!(
        "{}-{}",
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos(),
        std::process::id()
    )
}

#[cfg(test)]
mod service_tests {
    use super::*;
    // 服务测试完全隔离于仓库 temp，不访问真实 appDataDir。
    fn service(name: &str) -> Storage {
        let root = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../temp/backend-tests")
            .join(name);
        fs::create_dir_all(root.join("config")).unwrap();
        Storage {
            root: root.clone(),
            resources: Path::new(env!("CARGO_MANIFEST_DIR")).join("resources"),
            log: Mutex::new(File::create(root.join(format!("{}.log", stamp()))).unwrap()),
            opened: Mutex::new(None),
        }
    }
    #[test]
    fn config_refresh_and_reset_preserve_extra_values() {
        let service = service("config-service");
        let path = service.root.join("config/settings.json");
        fs::write(&path, br#"{"values":{"theme":"dark","obsolete":"keep"}}"#).unwrap();
        assert_eq!(service.settings(None).unwrap()["values"]["theme"], "dark");
        let second = self::service("config-service");
        service
            .settings(Some(
                json!({"reset":false,"values":{"resizeStyle":"handles"}}),
            ))
            .unwrap();
        second
            .settings(Some(json!({"reset":false,"values":{"theme":"light"}})))
            .unwrap();
        let fresh = service.settings(None).unwrap();
        assert_eq!(fresh["values"]["theme"], "light");
        assert_eq!(fresh["values"]["resizeStyle"], "handles");
        for invalid in [
            json!("reset"),
            json!({"reset":null,"values":{}}),
            json!({"reset":false,"values":null}),
            json!({"reset":false,"values":{"theme":42}}),
            json!({"values":{}}),
        ] {
            assert!(service.settings(Some(invalid)).is_err());
        }
        let reset = service
            .settings(Some(json!({"reset":true,"values":{}})))
            .unwrap();
        assert_eq!(reset["values"]["theme"], "system");
        assert_eq!(reset["values"]["obsolete"], "keep");
        fs::write(&path, "broken").unwrap();
        assert!(service.settings(None).is_err());
        assert_eq!(fs::read_to_string(&path).unwrap(), "broken");
    }
    #[test]
    fn another_instance_cannot_overwrite_changed_document() {
        let first = service("document-conflict");
        let second = service("document-conflict");
        let path = first.root.join("shared.feelorder");
        fs::copy(first.resources.join("adder.feelorder"), &path).unwrap();
        let mut a = first.open(path.clone(), false).unwrap()["document"].clone();
        let b = second.open(path.clone(), false).unwrap()["document"].clone();
        a["modules"][0]["name"] = json!("changed");
        first.save(path.clone(), a).unwrap();
        assert!(second.save(path.clone(), b).is_err());
        assert_eq!(
            document::Snapshot::read(&path).unwrap().content["modules"][0]["name"],
            "changed"
        );
    }

    // 用只读文件句柄注入真实日志 I/O 失败，验证成功的文件事务不会被撤销。
    #[test]
    fn log_failure_keeps_open_and_save_results_consistent() {
        let service = service("log-failure");
        let a = service.root.join("a.feelorder");
        let b = service.root.join("b.feelorder");
        fs::copy(service.resources.join("adder.feelorder"), &a).unwrap();
        let mut content_b = document::Snapshot::read(&a).unwrap().content;
        content_b["modules"][0]["name"] = json!("B");
        fs::write(&b, document::encode(&content_b).unwrap()).unwrap();
        service.open(a.clone(), false).unwrap();
        let original_a = fs::read(&a).unwrap();
        *service.log.lock().unwrap() = File::open(&a).unwrap();
        assert!(service.record("backend", "info", "probe").is_err());

        let opened = service.open(b.clone(), false).unwrap();
        assert_eq!(opened["document"]["modules"][0]["name"], "B");
        assert_eq!(opened["path"], b.to_string_lossy().as_ref());
        assert_eq!(opened["warnings"].as_array().unwrap().len(), 1);
        let mut edited = opened["document"].clone();
        edited["modules"][0]["name"] = json!("B edited");
        let saved = service.save(b.clone(), edited).unwrap();
        assert_eq!(saved["path"], b.to_string_lossy().as_ref());
        assert_eq!(saved["warnings"].as_array().unwrap().len(), 1);
        assert_eq!(fs::read(&a).unwrap(), original_a);
        assert_eq!(
            document::Snapshot::read(&b).unwrap().content["modules"][0]["name"],
            "B edited"
        );
        let state = service.opened.lock().unwrap();
        assert_eq!(state.as_ref().unwrap().0, b);
        assert_eq!(state.as_ref().unwrap().1, fs::read(&b).unwrap());
    }

    // 在读取原始字节后替换磁盘文件，旧内容必须继续绑定旧基准并拒绝覆盖新文件。
    #[test]
    fn snapshot_keeps_content_and_conflict_baseline_together() {
        let service = service("snapshot-race");
        let path = service.root.join("shared.feelorder");
        fs::copy(service.resources.join("adder.feelorder"), &path).unwrap();
        let old_bytes = fs::read(&path).unwrap();
        let mut external = document::Snapshot::from_bytes(old_bytes.clone())
            .unwrap()
            .content;
        external["modules"][0]["name"] = json!("external edit");
        let external_bytes = document::encode(&external).unwrap();
        fs::write(&path, &external_bytes).unwrap();
        let snapshot = document::Snapshot::from_bytes(old_bytes.clone()).unwrap();
        let opened = service
            .open_snapshot(path.clone(), false, snapshot)
            .unwrap();
        assert_ne!(opened["document"]["modules"][0]["name"], "external edit");
        assert_eq!(
            service.opened.lock().unwrap().as_ref().unwrap().1,
            old_bytes
        );
        assert!(
            service
                .save(path.clone(), opened["document"].clone())
                .is_err()
        );
        assert_eq!(fs::read(&path).unwrap(), external_bytes);
    }

    // 解析失败不能切换已有文档；目标写入失败也不能切换会话保存路径。
    #[test]
    fn failed_open_or_save_keeps_previous_session() {
        let service = service("failed-session");
        let valid = service.root.join("valid.feelorder");
        let invalid = service.root.join("invalid.feelorder");
        fs::copy(service.resources.join("adder.feelorder"), &valid).unwrap();
        fs::write(&invalid, "invalid zip").unwrap();
        let opened = service.open(valid.clone(), false).unwrap();
        let before = service.opened.lock().unwrap().clone();
        assert!(service.open(invalid, false).is_err());
        assert_eq!(*service.opened.lock().unwrap(), before);
        let target = service.root.join("missing-parent/target.feelorder");
        assert!(service.save(target, opened["document"].clone()).is_err());
        assert_eq!(*service.opened.lock().unwrap(), before);
        assert_eq!(fs::read(&valid).unwrap(), before.unwrap().1);
        let example = service
            .open(service.resources.join("adder.feelorder"), true)
            .unwrap();
        assert_eq!(example["path"].as_str(), Some(""));
    }
}
// 写入和同步完成才替换目标，失败时清理临时文件。
pub fn replace(path: &Path, write: impl FnOnce(File) -> Result<()>) -> Result<()> {
    let temporary = path.with_extension(format!("{}.tmp", stamp()));
    let result = (|| {
        let file = OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&temporary)
            .map_err(|e| e.to_string())?;
        write(file)?;
        fs::rename(&temporary, path).map_err(|e| e.to_string())
    })();
    if result.is_err() {
        let _ = fs::remove_file(&temporary);
    }
    result
}
// 递归补齐缺失键，保留用户值和额外字段。
pub fn fill_missing(local: &mut Value, defaults: &Value) {
    // 声明数组按稳定标识合并，配置顺序不变，新增默认声明追加到末尾。
    if let (Some(items), Some(default_items)) = (local.as_array_mut(), defaults.as_array()) {
        for default in default_items {
            let identity = ["id", "key", "value"]
                .into_iter()
                .find(|key| default[*key].is_string());
            if let Some(key) = identity {
                if let Some(item) = items.iter_mut().find(|item| item[key] == default[key]) {
                    fill_missing(item, default);
                } else {
                    items.push(default.clone());
                }
            }
        }
        return;
    }
    if let (Some(local), Some(defaults)) = (local.as_object_mut(), defaults.as_object()) {
        for (key, default) in defaults {
            match local.get_mut(key) {
                Some(value) => fill_missing(value, default),
                None => {
                    local.insert(key.clone(), default.clone());
                }
            }
        }
    }
}

// 默认资源同时提供声明形状；异常热修改保留在磁盘并返回错误，避免破坏当前 UI。
fn validate_shape(value: &Value, template: &Value, path: &str) -> Result<()> {
    match template {
        Value::Object(fields) => {
            if !value.is_object() {
                return Err(format!("{path} 需要对象"));
            }
            for (key, expected) in fields {
                validate_shape(&value[key], expected, &format!("{path}.{key}"))?;
            }
        }
        Value::Array(items) => {
            let values = value.as_array().ok_or_else(|| format!("{path} 需要数组"))?;
            if let Some(expected) = items.first() {
                for (index, item) in values.iter().enumerate() {
                    validate_shape(item, expected, &format!("{path}[{index}]"))?;
                }
            }
        }
        Value::String(_) if !value.is_string() => return Err(format!("{path} 需要字符串")),
        Value::Bool(_) if !value.is_boolean() => return Err(format!("{path} 需要布尔值")),
        Value::Number(_) if !value.is_number() => return Err(format!("{path} 需要数字")),
        _ => {}
    }
    Ok(())
}
impl Storage {
    pub fn new(app: &AppHandle) -> Result<Self> {
        let root = app.path().app_data_dir().map_err(|e| e.to_string())?;
        let resources = app
            .path()
            .resource_dir()
            .map_err(|e| e.to_string())?
            .join("resources");
        fs::create_dir_all(root.join("config")).map_err(|e| e.to_string())?;
        fs::create_dir_all(root.join("logs")).map_err(|e| e.to_string())?;
        let log = OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(root.join("logs").join(format!("{}.log", stamp())))
            .map_err(|e| e.to_string())?;
        let storage = Self {
            root,
            resources,
            log: Mutex::new(log),
            opened: Mutex::new(None),
        };
        // 配置异常留给前端启动页报告，用户修正文件后可热重试。
        if let Err(error) = storage.settings(None) {
            storage.record("backend", "error", &error)?;
        }
        storage.record("backend", "info", "application started")?;
        Ok(storage)
    }
    pub fn record(&self, source: &str, level: &str, message: &str) -> Result<()> {
        let mut log = self.log.lock().map_err(|e| e.to_string())?;
        writeln!(
            log,
            "{}",
            json!({"time":stamp(),"source":source,"level":level,"message":message})
        )
        .map_err(|e| e.to_string())?;
        log.flush().map_err(|e| e.to_string())
    }
    pub fn settings(&self, patch: Option<Value>) -> Result<Value> {
        // 锁文件独立于被替换的配置文件，多个实例在锁内读取最新内容。
        let lock = OpenOptions::new()
            .create(true)
            .truncate(false)
            .read(true)
            .write(true)
            .open(self.root.join("config/settings.lock"))
            .map_err(|e| e.to_string())?;
        lock.lock().map_err(|e| e.to_string())?;
        let defaults: Value = serde_json::from_slice(
            &fs::read(self.resources.join("settings.json")).map_err(|e| e.to_string())?,
        )
        .map_err(|e| e.to_string())?;
        let path = self.root.join("config/settings.json");
        let original = if path.exists() {
            Some(fs::read(&path).map_err(|e| e.to_string())?)
        } else {
            None
        };
        let mut config: Value = match &original {
            Some(bytes) => {
                serde_json::from_slice(bytes).map_err(|e| format!("settings.json: {e}"))?
            }
            None => defaults.clone(),
        };
        if !config.is_object() {
            return Err("settings.json 根节点需要对象".into());
        }
        fill_missing(&mut config, &defaults);
        validate_shape(&config, &defaults, "settings.json")?;
        if !config["values"].is_object() {
            return Err("settings.json.values 需要对象".into());
        }
        if let Some(patch) = patch {
            // 固定协议对象分别声明操作及设置值，拒绝遗漏字段和混用 JSON 类型。
            let reset = patch["reset"]
                .as_bool()
                .ok_or("settings_update.patch.reset 需要布尔值")?;
            let values = patch["values"]
                .as_object()
                .ok_or("settings_update.patch.values 需要对象")?;
            if !values.values().all(Value::is_string) {
                return Err("settings_update.patch.values 的值需要字符串".into());
            }
            let changes = if reset {
                config["defaults"]
                    .as_object()
                    .ok_or("defaults 需要对象")?
                    .clone()
            } else {
                values.clone()
            };
            for (key, value) in changes {
                config["values"][key] = value;
            }
        }
        for field in ["values", "defaults", "labels", "document"] {
            if !config[field].is_object() {
                return Err(format!("settings.json.{field} 需要对象"));
            }
        }
        for field in ["sections", "sidebar"] {
            if !config[field].is_array() {
                return Err(format!("settings.json.{field} 需要数组"));
            }
        }
        for section in config["sections"].as_array().unwrap() {
            for setting in section["settings"]
                .as_array()
                .ok_or("section.settings 需要数组")?
            {
                let key = setting["key"].as_str().ok_or("setting.key 需要字符串")?;
                let options = setting["options"]
                    .as_array()
                    .ok_or("setting.options 需要数组")?;
                for source in ["values", "defaults"] {
                    if !options.iter().any(|o| o["value"] == config[source][key]) {
                        return Err(format!("{source}.{key} 不在选项中"));
                    }
                }
            }
        }
        let bytes = serde_json::to_vec_pretty(&config).map_err(|e| e.to_string())?;
        if original.as_ref() != Some(&bytes) {
            replace(&path, |mut file| {
                file.write_all(&bytes).map_err(|e| e.to_string())?;
                file.sync_all().map_err(|e| e.to_string())
            })?;
        }
        Ok(config)
    }
    pub fn open(&self, path: PathBuf, example: bool) -> Result<Value> {
        let snapshot = document::Snapshot::read(&path)?;
        self.open_snapshot(path, example, snapshot)
    }
    // 校验完成后一次提交内容及基准；提交后的诊断失败只作为警告返回。
    fn open_snapshot(
        &self,
        path: PathBuf,
        example: bool,
        snapshot: document::Snapshot,
    ) -> Result<Value> {
        *self.opened.lock().map_err(|e| e.to_string())? = if example {
            None
        } else {
            Some((path.clone(), snapshot.bytes))
        };
        let warnings = self.record_operation(&format!("opened {}", path.display()));
        Ok(
            json!({"document":snapshot.content,"path":if example { String::new() } else { path.to_string_lossy().into_owned() },"warnings":warnings}),
        )
    }
    // 文档操作成功与日志状态分别表达，前端能显示诊断而不丢弃已提交结果。
    fn record_operation(&self, message: &str) -> Vec<String> {
        match self.record("backend", "info", message) {
            Ok(()) => Vec::new(),
            Err(error) => vec![format!("日志写入失败：{error}")],
        }
    }
    pub fn save(&self, path: PathBuf, document: Value) -> Result<Value> {
        let bytes = document::encode(&document)?;
        // 所有实例共享保存锁，确保外部修改检查与替换处于同一临界区。
        let lock = OpenOptions::new()
            .create(true)
            .truncate(false)
            .read(true)
            .write(true)
            .open(self.root.join("config/documents.lock"))
            .map_err(|e| e.to_string())?;
        lock.lock().map_err(|e| e.to_string())?;
        let mut opened = self.opened.lock().map_err(|e| e.to_string())?;
        if let Some((previous, bytes)) = opened.as_ref() {
            if previous == &path && fs::read(&path).map_err(|e| e.to_string())? != *bytes {
                return Err("文件已被其他实例修改，请另存为或重新打开。".into());
            }
        }
        replace(&path, |mut file| {
            file.write_all(&bytes).map_err(|e| e.to_string())?;
            file.sync_all().map_err(|e| e.to_string())
        })?;
        // 替换成功后直接采用刚写入的字节，避免再次读取造成失败或绑定外部新内容。
        *opened = Some((path.clone(), bytes));
        let warnings = self.record_operation(&format!("saved {}", path.display()));
        Ok(json!({"path":path.to_string_lossy(),"warnings":warnings}))
    }
}
