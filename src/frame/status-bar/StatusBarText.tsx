import type { ReactNode } from "react";

import {
    frameIcons,
    isIconName,
} from "../icons";
import { STATUS_BAR_ICON_SIZE } from "../sizes";

// 将文字中的已登记图标标记替换为 SVG，其余字符按原样显示。
export function StatusBarText({ text }: { text: string }) {
    const segments: ReactNode[] = [];
    let textStart = 0;

    // 将连续的普通空白折叠为一个空格，保证状态栏文字保持单行。
    function appendTextSegment(segmentEnd: number) {
        const segment = text.slice(
            textStart,
            segmentEnd,
        ).replace(/[ \t\r\n\f]+/g, " ");
        if (segment.length === 0) {
            return;
        }

        segments.push(<span key={`text-${textStart}`}>{segment}</span>);
    }

    // 记录上一个图标的结束位置，保留图标之间的文字和原有顺序。
    for (const match of text.matchAll(/\$\(([a-z0-9-]+)\)/g)) {
        const iconName = match[1];
        if (!isIconName(iconName)) {
            continue;
        }

        const StatusIcon = frameIcons[iconName];
        const tokenStart = match.index;
        appendTextSegment(tokenStart);
        segments.push(
            <StatusIcon
                key={tokenStart}
                className="status-bar-icon"
                size={STATUS_BAR_ICON_SIZE}
                aria-hidden="true"
            />,
        );
        textStart = tokenStart + match[0].length;
    }

    appendTextSegment(text.length);
    return <>{segments}</>;
}
