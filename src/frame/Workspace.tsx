import { Allotment, LayoutPriority } from "allotment";
import "allotment/dist/style.css";

import { Container } from "./Container";
import { getActivityBarItems } from "./activity-bar";
import "./Workspace.css";

// 尺寸依据 VS Code 源码：
// - ActivitybarPart.ACTIVITYBAR_WIDTH = 48
// - SidebarPart.minimumWidth = 170
const ACTIVITY_BAR_WIDTH = 48;
const SIDEBAR_MIN_WIDTH = 170;

export function Workspace() {
    const activityBarItems = getActivityBarItems();
    const topItems = activityBarItems.filter((item) => item.align === "top");
    const bottomItems = activityBarItems.filter((item) => item.align === "bottom");

    return (
        <div className="workspace">
            <Allotment className="workspace-split" proportionalLayout={false}>
                {/* 活动栏：固定 48px；注册条目按 top/bottom 分组 */}
                <Allotment.Pane preferredSize={ACTIVITY_BAR_WIDTH} minSize={ACTIVITY_BAR_WIDTH} maxSize={ACTIVITY_BAR_WIDTH}>
                    <Container as="nav" name="活动栏" className="activity-bar">
                        <div className="activity-bar-group-top">
                            {topItems.map((item) => (
                                <div key={item.id}>{item.content}</div>
                            ))}
                        </div>

                        <div className="activity-bar-group-bottom">
                            {bottomItems.map((item) => (
                                <div key={item.id}>{item.content}</div>
                            ))}
                        </div>
                    </Container>
                </Allotment.Pane>

                {/* 主侧边栏：呈现活动栏选中视图容器的视图；当前没有选中项，隐藏 */}
                <Allotment.Pane visible={false} preferredSize="25%" minSize={SIDEBAR_MIN_WIDTH} snap>
                    <Container as="aside" name="主侧边栏" className="primary-sidebar" />
                </Allotment.Pane>

                {/* 编辑器：优先吸收剩余空间 */}
                <Allotment.Pane priority={LayoutPriority.High}>
                    <Container as="main" name="编辑器" className="editor" />
                </Allotment.Pane>

                {/* 辅助侧边栏：默认隐藏，不占空间 */}
                <Allotment.Pane visible={false}>
                    <Container as="aside" name="辅助侧边栏" className="secondary-sidebar" />
                </Allotment.Pane>
            </Allotment>
        </div>
    );
}
