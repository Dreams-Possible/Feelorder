import { X } from "lucide-react";
import {
    useEffect,
    useRef,
} from "react";

import { useI18n } from "../../i18n";
import type { ProgramView } from "../program";
import { WORKSPACE_CLOSE_ICON_SIZE } from "../sizes";

import "./FrontScreenItem.css";

// 在当前窗口上方显示程序视图，关闭时交回工作区。
export function FrontScreenItem({ view, onClose }: { view: ProgramView; onClose: () => void }) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const { translate } = useI18n();
    const View = view.view;

    // 使用原生模态行为隔离后台操作，并支持 Escape 关闭。
    function showView() {
        const dialog = dialogRef.current;
        if (dialog !== null && !dialog.open) {
            dialog.showModal();
        }
    }

    useEffect(
        showView,
        [],
    );

    // 走原生关闭流程，恢复入口按钮焦点。
    function handleClose() {
        dialogRef.current?.close();
    }

    return (
        <dialog
            ref={dialogRef}
            className="front-screen-item"
            aria-label={view.label}
            onClose={onClose}
        >
            <header className="front-screen-header">
                <button
                    type="button"
                    className="front-screen-close"
                    aria-label={translate("frame.frontScreen.close")}
                    onClick={handleClose}
                >
                    <X
                        size={WORKSPACE_CLOSE_ICON_SIZE}
                        aria-hidden="true"
                    />
                </button>
            </header>
            <div className="front-screen-content">
                <View />
            </div>
        </dialog>
    );
}
