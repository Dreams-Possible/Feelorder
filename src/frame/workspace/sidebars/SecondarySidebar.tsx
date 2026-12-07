import { useState } from "react";

import { useI18n } from "../../../i18n";
import { Container } from "../../Container";
import type { ProgramView } from "../../program";
import "./SecondarySidebar.css";

// 辅助侧栏独立管理文字入口的选择，一次显示一个已注册的视图。
export function SecondarySidebar({ views }: { views: readonly ProgramView[] }) {
    // 随当前语言更新框架区域的无障碍文案。
    const { translate } = useI18n();
    const [
        selectedViewId,
        setSelectedViewId,
    ] = useState<string | null>(null);
    let selectedView = views.find((view) => view.id === selectedViewId);

    if (selectedView === undefined) {
        selectedView = views[0];
    }

    // 每个按钮只选择对应的视图，不改变侧栏是否展开。
    function renderViewButton(view: ProgramView) {
        const isSelected = view.id === selectedView?.id;

        // 由框架记录右侧栏选择，不调用内置程序的切换逻辑。
        function handleSelectView() {
            setSelectedViewId(view.id);
        }

        return (
            <button
                key={view.id}
                type="button"
                className="workspace-tab"
                aria-pressed={isSelected}
                onClick={handleSelectView}
            >
                {view.label}
            </button>
        );
    }

    const viewButtons = views.map(renderViewButton);
    let content = null;
    if (selectedView !== undefined) {
        const SelectedView = selectedView.view;
        content = <SelectedView key={selectedView.id} />;
    }

    return (
        <Container
            as="aside"
            name={translate("frame.sidebar.secondary")}
            className="secondary-sidebar"
        >
            <div
                className="workspace-tabs secondary-sidebar-switcher"
                role="group"
                aria-label={translate("frame.sidebar.views")}
            >
                {viewButtons}
            </div>
            <div className="secondary-sidebar-content">{content}</div>
        </Container>
    );
}
