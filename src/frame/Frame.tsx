import { Allotment } from "allotment";
import "allotment/dist/style.css";

import { TitleBar } from "./TitleBar";
import { Workspace } from "./Workspace";
import { StatusBar } from "./StatusBar";
import "./Frame.css";

// 22px：VS Code statusbarpart.css 中 .statusbar 的高度
const STATUS_BAR_HEIGHT = 22;

export function Frame() {
    return (
        <div className="frame">
            <TitleBar />
            <div className="frame-body">
                <Allotment vertical className="frame-split">
                    {/* 工作区：活动栏、侧边栏、编辑器 */}
                    <Allotment.Pane>
                        <Workspace />
                    </Allotment.Pane>

                    {/* 状态栏：固定高度，不可拖动 */}
                    <Allotment.Pane preferredSize={STATUS_BAR_HEIGHT} minSize={STATUS_BAR_HEIGHT} maxSize={STATUS_BAR_HEIGHT}>
                        <StatusBar />
                    </Allotment.Pane>
                </Allotment>
            </div>
        </div>
    );
}
