import { Container } from "./Container";
import { getStatusBarItems } from "./status-bar";
import "./StatusBar.css";

export function StatusBar() {
    const items = getStatusBarItems();
    const left = items.filter((item) => item.align === "left");
    const right = items.filter((item) => item.align === "right");

    return (
        <Container as="footer" name="状态栏" className="status-bar">
            {/* 左侧：作用于整个工作区 */}
            <div className="status-bar-group-left">
                {left.map((item) => (
                    <div key={item.id}>{item.content}</div>
                ))}
            </div>

            {/* 右侧：作用于当前活动文件 */}
            <div className="status-bar-group-right">
                {right.map((item) => (
                    <div key={item.id}>{item.content}</div>
                ))}
            </div>
        </Container>
    );
}
