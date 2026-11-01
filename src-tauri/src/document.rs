// 文档容器服务：保留原始 JSON 字段，先检查结构，再检查引用。
use serde_json::{Value, json};
use std::{
    collections::{HashMap, HashSet},
    fs,
    io::{Cursor, Read, Write},
    path::Path,
};
use zip::{ZipArchive, ZipWriter, write::SimpleFileOptions};

pub const PARTS: [&str; 4] = ["modules", "connections", "layout", "types"];
type Result<T> = std::result::Result<T, String>;

// 所有错误包含字段路径，便于定位损坏内容。
fn require(ok: bool, path: &str) -> Result<()> {
    if ok {
        Ok(())
    } else {
        Err(format!("文档检查失败：{path}"))
    }
}
fn strings(value: &Value, keys: &[&str], path: &str) -> Result<()> {
    for key in keys {
        require(value[*key].is_string(), &format!("{path}.{key} 需要字符串"))?;
    }
    Ok(())
}
fn color(value: &Value, path: &str) -> Result<()> {
    let text = value["color"].as_str().unwrap_or("invalid");
    require(
        text.is_empty()
            || (text.len() == 7
                && text.starts_with('#')
                && text[1..].bytes().all(|b| b.is_ascii_hexdigit())),
        &format!("{path}.color"),
    )
}
fn identity<'a>(value: &'a Value, seen: &mut HashSet<&'a str>, path: &str) -> Result<()> {
    let id = value["id"].as_str().unwrap_or("");
    require(
        !id.is_empty() && seen.insert(id),
        &format!("{path}.id 为空或重复"),
    )
}

pub fn validate(doc: &Value) -> Result<()> {
    // 第一阶段只检查固定字段和 JSON 形状，扩展对象内容由使用者定义。
    for part in PARTS {
        require(
            doc[part].is_array(),
            &format!("{part}.json.{part} 需要数组"),
        )?;
    }
    for (i, t) in doc["types"].as_array().unwrap().iter().enumerate() {
        let p = format!("types.json.types[{i}]");
        strings(t, &["id", "name", "color"], &p)?;
        color(t, &p)?;
        require(t["extensions"].is_object(), &format!("{p}.extensions"))?;
    }
    for (i, m) in doc["modules"].as_array().unwrap().iter().enumerate() {
        let p = format!("modules.json.modules[{i}]");
        strings(m, &["id", "name", "comment", "parentId"], &p)?;
        require(m["extensions"].is_object(), &format!("{p}.extensions"))?;
        require(
            m["subgraph"].is_boolean(),
            &format!("{p}.subgraph 需要布尔值"),
        )?;
        for direction in ["inputs", "outputs"] {
            require(m[direction].is_array(), &format!("{p}.{direction}"))?;
            for (j, port) in m[direction].as_array().unwrap().iter().enumerate() {
                let pp = format!("{p}.{direction}[{j}]");
                strings(port, &["id", "name", "typeId", "color", "comment"], &pp)?;
                color(port, &pp)?;
                require(port["extensions"].is_object(), &format!("{pp}.extensions"))?;
            }
        }
    }
    for (i, c) in doc["connections"].as_array().unwrap().iter().enumerate() {
        let p = format!("connections.json.connections[{i}]");
        strings(c, &["id", "comment", "scopeId"], &p)?;
        for end in ["from", "to"] {
            strings(&c[end], &["moduleId", "portId"], &format!("{p}.{end}"))?;
        }
    }
    for (i, l) in doc["layout"].as_array().unwrap().iter().enumerate() {
        let p = format!("layout.json.layout[{i}]");
        strings(l, &["moduleId"], &p)?;
        for axis in ["x", "y"] {
            require(
                l["position"][axis].as_f64().is_some(),
                &format!("{p}.position.{axis}"),
            )?;
        }
    }
    // 第二阶段检查身份和引用；连接类型不匹配交由 UI 提示。
    let mut types = HashSet::new();
    for t in doc["types"].as_array().unwrap() {
        identity(t, &mut types, "types.json.types")?;
    }
    let mut modules = HashSet::new();
    for m in doc["modules"].as_array().unwrap() {
        identity(m, &mut modules, "modules.json.modules")?;
        let mut ports = HashSet::new();
        for port in m["inputs"]
            .as_array()
            .unwrap()
            .iter()
            .chain(m["outputs"].as_array().unwrap())
        {
            identity(port, &mut ports, "modules.json.modules.*puts")?;
            require(
                types.contains(port["typeId"].as_str().unwrap()),
                "modules.json.modules.*puts.typeId 引用不存在",
            )?;
        }
    }
    let index: HashMap<&str, &Value> = doc["modules"]
        .as_array()
        .unwrap()
        .iter()
        .map(|module| (module["id"].as_str().unwrap(), module))
        .collect();
    // 层级用引用平铺保存；迭代检查父链，允许任意深度但禁止循环封装。
    let mut checked = HashSet::new();
    for id in index.keys() {
        let mut current = *id;
        let mut chain = HashSet::new();
        loop {
            if checked.contains(current) {
                break;
            }
            require(
                chain.insert(current),
                "modules.json.modules.parentId 存在循环封装",
            )?;
            let parent = index[current]["parentId"].as_str().unwrap();
            if parent.is_empty() {
                break;
            }
            let container = index
                .get(parent)
                .ok_or_else(|| format!("modules.json.modules[{current}].parentId 引用不存在"))?;
            require(
                container["subgraph"] == true,
                &format!("modules.json.modules[{current}].parentId 必须引用封装模块"),
            )?;
            current = parent;
        }
        checked.extend(chain);
    }
    let mut connections = HashSet::new();
    for c in doc["connections"].as_array().unwrap() {
        identity(c, &mut connections, "connections.json.connections")?;
        let scope = c["scopeId"].as_str().unwrap();
        if !scope.is_empty() {
            let id = scope;
            require(
                index
                    .get(id)
                    .is_some_and(|module| module["subgraph"] == true),
                "connections.json.connections.scopeId 引用不存在的子图",
            )?;
        }
        for (end, direction) in [("from", "outputs"), ("to", "inputs")] {
            let endpoint = c[end]["moduleId"].as_str().unwrap();
            let module = index.get(endpoint);
            // 子图输入在内部充当来源，子图输出在内部充当目标；普通模块仍遵循左右 IO。
            let boundary = scope == endpoint;
            let direction = if boundary {
                if end == "from" { "inputs" } else { "outputs" }
            } else {
                direction
            };
            require(
                boundary || module.is_some_and(|m| m["parentId"].as_str() == Some(scope)),
                &format!("connections.json.connections.{end} 跨越子图边界"),
            )?;
            require(
                module.is_some_and(|m| {
                    m[direction]
                        .as_array()
                        .unwrap()
                        .iter()
                        .any(|p| p["id"] == c[end]["portId"])
                }),
                &format!("connections.json.connections.{end} 引用不存在"),
            )?;
        }
    }
    let mut layouts = HashSet::new();
    for l in doc["layout"].as_array().unwrap() {
        let id = l["moduleId"].as_str().unwrap();
        require(
            modules.contains(id) && layouts.insert(id),
            "layout.json.layout.moduleId 引用不存在或重复",
        )?;
    }
    require(layouts == modules, "layout.json.layout 缺少模块位置")
}

// 内容和冲突基准由同一次磁盘读取构造，文件之后变化也不会改变此快照。
pub struct Snapshot {
    pub content: Value,
    pub bytes: Vec<u8>,
}
impl Snapshot {
    pub fn read(path: &Path) -> Result<Self> {
        Self::from_bytes(fs::read(path).map_err(|e| e.to_string())?)
    }
    // 从固定字节解析，供文件读取和快照一致性检查复用。
    pub fn from_bytes(bytes: Vec<u8>) -> Result<Self> {
        let content = decode(&bytes)?;
        Ok(Self { content, bytes })
    }
}

// 只解析四个根条目，不解压到文件系统，容器路径无法写出目标目录。
fn decode(bytes: &[u8]) -> Result<Value> {
    let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(|e| e.to_string())?;
    let mut doc = json!({});
    let mut roots = json!({});
    for part in PARTS {
        let name = format!("{part}.json");
        require(
            archive.file_names().filter(|n| *n == name).count() == 1,
            &format!("{name} 缺失或重复"),
        )?;
        let mut text = String::new();
        archive
            .by_name(&name)
            .map_err(|e| e.to_string())?
            .read_to_string(&mut text)
            .map_err(|e| e.to_string())?;
        let mut root: Value = serde_json::from_str(&text).map_err(|e| format!("{name}: {e}"))?;
        // 主数组转移到唯一编辑数据中；fileRoots 只携带根级扩展，避免 IPC 重复整份文档。
        doc[part] = root
            .as_object_mut()
            .and_then(|object| object.remove(part))
            .unwrap_or(Value::Null);
        roots[part] = root;
    }
    validate(&doc)?;
    // 根级扩展同样随文档往返，避免编辑保存丢失用户字段。
    doc["fileRoots"] = roots;
    Ok(doc)
}

// 在替换文件前完成序列化；同一份结果同时用于磁盘写入和后续冲突检测。
pub fn encode(doc: &Value) -> Result<Vec<u8>> {
    validate(doc)?;
    let mut archive = ZipWriter::new(Cursor::new(Vec::new()));
    for part in PARTS {
        let mut root = doc["fileRoots"][part]
            .as_object()
            .cloned()
            .unwrap_or_default();
        root.insert(part.to_owned(), doc[part].clone());
        archive
            .start_file(
                format!("{part}.json"),
                SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated),
            )
            .map_err(|e| e.to_string())?;
        archive
            .write_all(&serde_json::to_vec_pretty(&root).map_err(|e| e.to_string())?)
            .map_err(|e| e.to_string())?;
    }
    Ok(archive.finish().map_err(|e| e.to_string())?.into_inner())
}

#[cfg(test)]
mod tests {
    use super::*;
    // 测试使用打包的真实示例，并在仓库 temp 内生成往返文件。
    fn sample() -> Value {
        Snapshot::read(&Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/adder.feelorder"))
            .unwrap()
            .content
    }
    #[test]
    fn validates_required_fields_and_references() {
        let original = sample();
        let mut missing = original.clone();
        missing["modules"][0]["outputs"][0]
            .as_object_mut()
            .unwrap()
            .remove("color");
        assert!(validate(&missing).unwrap_err().contains("color"));
        let mut broken = original.clone();
        broken["connections"][0]["to"]["portId"] = json!("missing");
        assert!(validate(&broken).is_err());
        let mut duplicate = original.clone();
        duplicate["modules"][1]["id"] = duplicate["modules"][0]["id"].clone();
        assert!(validate(&duplicate).is_err());
        let mut mismatch = original;
        mismatch["modules"][1]["inputs"][0]["typeId"] = json!("string");
        assert!(validate(&mismatch).is_ok());
    }
    #[test]
    fn fixed_hierarchy_fields_have_one_required_type() {
        let original = sample();
        for (part, key) in [
            ("modules", "parentId"),
            ("modules", "subgraph"),
            ("connections", "scopeId"),
        ] {
            for invalid in [Value::Null, json!(42), json!([])] {
                let mut doc = original.clone();
                doc[part][0][key] = invalid;
                assert!(validate(&doc).is_err(), "{part}.{key} 必须拒绝错误类型");
            }
            let mut doc = original.clone();
            doc[part][0].as_object_mut().unwrap().remove(key);
            assert!(validate(&doc).is_err(), "{part}.{key} 必须存在");
        }
    }
    #[test]
    fn roundtrip_preserves_content_and_unknown_fields() {
        let mut doc = sample();
        for part in PARTS {
            assert!(
                doc["fileRoots"][part].get(part).is_none(),
                "主数组只保留一份"
            );
        }
        doc["modules"][0]["future"] = json!({"animal": [1, "cat"]});
        doc["fileRoots"]["modules"]["extra"] = json!(true);
        let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../temp/backend-tests");
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("roundtrip.feelorder");
        std::fs::write(&path, encode(&doc).unwrap()).unwrap();
        let reopened = Snapshot::read(&path).unwrap().content;
        for part in PARTS {
            assert_eq!(doc[part], reopened[part]);
        }
        assert_eq!(reopened["fileRoots"]["modules"]["extra"], true);
    }
    // 子图接口在内部反向使用，文件往返保持层级和跨界转接关系。
    #[test]
    fn validates_subgraph_scopes_and_deep_hierarchy() {
        let port =
            json!({"id":"p","name":"p","typeId":"t","color":"","comment":"","extensions":{}});
        let mut doc = json!({"types":[{"id":"t","name":"t","color":"","extensions":{}}],"modules":[],"layout":[],"connections":[]});
        for i in 0..2000 {
            let id = i.to_string();
            doc["modules"].as_array_mut().unwrap().push(json!({"id":id,"name":id,"comment":"","extensions":{},"inputs":[port.clone()],"outputs":[],"subgraph":true,"parentId":if i==0 {json!("")}else{json!((i-1).to_string())}}));
            doc["layout"]
                .as_array_mut()
                .unwrap()
                .push(json!({"moduleId":id,"position":{"x":0,"y":0}}));
        }
        doc["connections"] = json!([{"id":"bridge","scopeId":"0","from":{"moduleId":"0","portId":"p"},"to":{"moduleId":"1","portId":"p"},"comment":""}]);
        validate(&doc).unwrap();
        let reopened = Snapshot::from_bytes(encode(&doc).unwrap()).unwrap().content;
        for part in PARTS {
            assert_eq!(doc[part], reopened[part]);
        }
        let mut broken = doc.clone();
        broken["connections"][0]["scopeId"] = json!("");
        assert!(validate(&broken).is_err());
        broken = doc.clone();
        broken["modules"][0]["parentId"] = json!("1999");
        assert!(validate(&broken).is_err());
        broken = doc;
        broken["modules"][0]["subgraph"] = json!(false);
        assert!(validate(&broken).is_err());
    }
    #[test]
    fn rejects_broken_container() {
        let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../temp/backend-tests");
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("broken.feelorder");
        std::fs::write(&path, "not a zip").unwrap();
        assert!(Snapshot::read(&path).is_err());
    }
}
