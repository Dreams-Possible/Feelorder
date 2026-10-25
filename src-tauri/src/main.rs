// 桌面可执行程序入口。
// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

// 委托库入口启动应用，便于桌面与移动入口共用初始化逻辑。
fn main() {
    feelorder_lib::run()
}
