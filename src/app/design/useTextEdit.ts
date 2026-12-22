// 属性字段与画布正文共用一次聚焦对应一次文档编辑的规则。
import {
    useLayoutEffect,
    useRef,
    type FocusEvent,
} from "react";

import { DiagramData } from "../share/document";

// 只管理文档历史分组，输入框内的撤销和恢复仍由浏览器处理。
export function useTextEdit() {
    const finish = useRef<(() => void) | null>(null);

    // 失焦和卸载可能先后发生，同一次输入只结算一次。
    function handleBlur() {
        const end = finish.current;
        finish.current = null;
        end?.();
    }

    // 只跟踪实时写入文档的文本框，颜色、下拉选择和 JSON 草稿独立处理。
    function handleFocus(event: FocusEvent<HTMLElement>) {
        const field = event.target;
        if (field.closest("dialog")) return;
        if (field instanceof HTMLInputElement) {
            if (field.type !== "text") return;
        } else if (!(field instanceof HTMLTextAreaElement)) {
            return;
        }
        handleBlur();
        finish.current = DiagramData.beginTextEdit(field.value) ?? null;
    }

    // 切换对象、缩小画布或关闭编辑器时，浏览器可能不再派发失焦事件。
    useLayoutEffect(
        function watchFields() {
            return handleBlur;
        },
        [],
    );

    return {
        handleFocus,
        handleBlur,
    };
}
