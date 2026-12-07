import { useI18n } from "../../../i18n";
import { Container } from "../../Container";
import type { ProgramView } from "../../program";
import "./PrimarySidebar.css";

// 主侧边栏显示框架按活动栏选择定位的程序视图。
export function PrimarySidebar({ view }: { view?: ProgramView }) {
    // 随当前语言更新框架区域的无障碍文案。
    const { translate } = useI18n();
    let content = null;

    if (view !== undefined) {
        const SelectedView = view.view;
        content = <SelectedView key={view.id} />;
    }

    return (
        <Container
            as="aside"
            name={translate("frame.sidebar.primary")}
            className="primary-sidebar"
        >
            {content}
        </Container>
    );
}
