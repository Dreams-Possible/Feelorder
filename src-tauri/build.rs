// Cargo 构建脚本，由编译流程调用。
// 根据 Tauri 配置生成构建所需资源和元数据。
fn main() {
    tauri_build::build()
}
