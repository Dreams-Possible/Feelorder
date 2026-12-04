import { Container } from "../Container";

import { StatusBarText } from "./StatusBarText";
import type { StatusBarItem } from "./status-bar";
import "./StatusBar.css";

// 状态栏将全局条目和当前文件条目分别放在左右两侧。
export function StatusBar({ items }: { items: readonly StatusBarItem[] }) {
    const leftItems = items.filter((item) => item.align === "left");
    const rightItems = items.filter((item) => item.align === "right");

    // 用注册标识作为键，维持条目重新排列时的身份。
    function renderItem(item: StatusBarItem) {
        if (item.onClick !== undefined) {
            return (
                <button
                    key={item.id}
                    type="button"
                    className="status-bar-item"
                    onClick={item.onClick}
                >
                    <StatusBarText text={item.text} />
                </button>
            );
        }

        return (
            <div
                key={item.id}
                className="status-bar-item"
            >
                <StatusBarText text={item.text} />
            </div>
        );
    }

    const leftEntries = leftItems.map(renderItem);
    const rightEntries = rightItems.map(renderItem);

    return (
        <Container
            as="footer"
            name="状态栏"
            className="status-bar"
        >
            {/* 左侧：作用于整个工作区 */}
            <div className="status-bar-group-left">{leftEntries}</div>

            {/* 右侧：作用于当前活动文件 */}
            <div className="status-bar-group-right">{rightEntries}</div>
        </Container>
    );
}
