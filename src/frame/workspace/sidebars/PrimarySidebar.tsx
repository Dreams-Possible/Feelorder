import { Container } from "../../Container";
import type { ProgramView } from "../../program";

import "./PrimarySidebar.css";

// 主侧边栏显示框架按活动栏选择定位的程序视图。
export function PrimarySidebar({ view }: { view?: ProgramView }) {
    let content = null;

    if (view !== undefined) {
        const SelectedView = view.view;
        content = <SelectedView key={view.id} />;
    }

    return (
        <Container
            as="aside"
            name="主侧边栏"
            className="primary-sidebar"
        >
            {content}
        </Container>
    );
}
