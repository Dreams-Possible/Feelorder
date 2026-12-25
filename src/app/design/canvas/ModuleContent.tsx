// 完整模式下标题、注释与正文共用输入回显和历史分组。缩小时卸载编辑框。
import { createContext, useState, type ChangeEvent, type MouseEvent } from "react";

import type { Module } from "../../share/document";
import { useTextEdit } from "../../share/properties/useTextEdit";
import { useDesignText } from "../messages";
import { replaceModule } from "../operations/edit";

// 共享画布已有的分级结果，避免每个模块都订阅连续缩放事件。
export const ShowContent = createContext(false);

interface TextProps {
    module: Module;
    field: "name" | "comment" | "content";
    selected: boolean;
}

export function ModuleText({ module, field, selected }: TextProps) {
    const text = useDesignText();
    const { handleFocus, handleBlur } = useTextEdit();
    // 节点较文档晚一步同步，输入期间保留原生光标、选区和文字撤销。
    const [draft, setDraft] = useState<string>();

    function change(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
        const value = event.currentTarget.value;
        replaceModule({ ...module, [field]: value }, value);
        setDraft(value);
    }

    function finish() {
        handleBlur();
        setDraft(undefined);
    }

    // 双击文本选词，标题栏留白仍可拖动和双击进入模块。
    function selectWord(event: MouseEvent) {
        event.stopPropagation();
    }

    const input = {
        "aria-label": text(field),
        value: draft ?? module[field],
        spellCheck: false,
        onFocus: handleFocus,
        onChange: change,
        onBlur: finish,
        onDoubleClick: selectWord,
    };
    if (field === "name") {
        return (
            <input
                {...input}
                className="module-name nodrag nopan"
                placeholder={text("unnamedNode")}
                onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur();
                }}
            />
        );
    }

    // 选中时提供空字段入口。编辑中即使删空，也保留输入框直到失焦。
    if (!selected && !module[field] && draft === undefined) return null;
    const comment = field === "comment";
    return (
        <textarea
            {...input}
            className={comment ? "module-comment nodrag nopan" : "module-content module-content-editor nodrag nopan"}
            placeholder={text(comment ? "addComment" : "addContent")}
            rows={1}
        />
    );
}
