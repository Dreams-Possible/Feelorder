import { Allotment } from "allotment";
import "allotment/dist/style.css";

import { EditorProvider } from "./workspace/editor/EditorProvider";
import { TitleBar } from "./title-bar/TitleBar";
import { Workspace } from "./workspace/Workspace";
import { StatusBar } from "./status-bar/StatusBar";

import {
    floatingLayoutStyle,
    STATUS_BAR_HEIGHT,
} from "./sizes";
import type { ProgramContributions } from "./program";
import "./Frame.css";

// 外层框架从上到下布置标题栏、工作区和状态栏。
export function Frame({ contributions }: { contributions: ProgramContributions }) {
    return (
        <div
            className="frame"
            style={floatingLayoutStyle}
        >
            <TitleBar />
            <div className="frame-body">
                <Allotment
                    vertical
                    className="frame-split"
                >
                    {/* 工作区：活动栏、侧边栏、编辑器 */}
                    <Allotment.Pane>
                        <EditorProvider>
                            <Workspace contributions={contributions.workspace} />
                        </EditorProvider>
                    </Allotment.Pane>

                    {/* 状态栏：固定高度，不可拖动 */}
                    <Allotment.Pane
                        preferredSize={STATUS_BAR_HEIGHT}
                        minSize={STATUS_BAR_HEIGHT}
                        maxSize={STATUS_BAR_HEIGHT}
                    >
                        <StatusBar items={contributions.statusBarItems} />
                    </Allotment.Pane>
                </Allotment>
            </div>
        </div>
    );
}
