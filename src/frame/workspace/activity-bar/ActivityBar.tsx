import { useI18n } from "../../../i18n";
import { Container } from "../../Container";
import { frameIcons } from "../../icons";
import {
    ACTIVITY_BAR_ICON_SIZE,
    ACTIVITY_BAR_ICON_STROKE_WIDTH,
} from "../../sizes";

import type { ActivityBarItem } from "./activity-bar";
import "./ActivityBar.css";

// 工作区提供活动栏条目和当前选择，并负责处理选择变化。
interface ActivityBarProps {
    items: readonly ActivityBarItem[];
    activeId: string | null;
    onSelect: (item: ActivityBarItem) => void;
}

// 活动栏按位置排列已注册的入口，并向工作区上报点击。
export function ActivityBar(
    {
        items,
        activeId,
        onSelect,
    }: ActivityBarProps,
) {
    const { translate } = useI18n();
    const topItems = items.filter((item) => item.align === "top");
    const bottomItems = items.filter((item) => item.align === "bottom");

    // 渲染入口按钮，并标记它是否对应当前选中的视图。
    function renderItem(item: ActivityBarItem) {
        const ItemIcon = frameIcons[item.icon];
        let popup: "dialog" | undefined;
        let pressed: boolean | undefined;

        switch (item.align) {
            case "top":
                pressed = activeId === item.id;
                break;
            case "bottom":
                popup = "dialog";
                break;
        }

        // 只上报被点击的条目，侧栏显隐由工作区决定。
        function handleClick() {
            onSelect(item);
        }

        return (
            <button
                key={item.id}
                type="button"
                className="activity-bar-button"
                title={item.label}
                aria-label={item.label}
                aria-pressed={pressed}
                aria-haspopup={popup}
                onClick={handleClick}
            >
                <span className="activity-bar-icon">
                    <ItemIcon
                        size={ACTIVITY_BAR_ICON_SIZE}
                        strokeWidth={ACTIVITY_BAR_ICON_STROKE_WIDTH}
                        aria-hidden="true"
                    />
                </span>
            </button>
        );
    }

    const topButtons = topItems.map(renderItem);
    const bottomButtons = bottomItems.map(renderItem);

    return (
        <Container
            as="nav"
            name={translate("frame.activityBar.name")}
            className="activity-bar"
        >
            <div className="activity-bar-group-top">{topButtons}</div>
            <div className="activity-bar-group-bottom">{bottomButtons}</div>
        </Container>
    );
}
