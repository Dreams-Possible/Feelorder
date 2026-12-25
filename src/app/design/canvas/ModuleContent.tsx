// 画布中的模块正文沿用原有布局，只有完整模式需要可编辑的文本框。
import {
    createContext,
    useContext,
    useState,
    type ChangeEvent,
    type MouseEvent,
} from "react";

import type { Module } from "../../share/document";
import { replaceModule } from "../operations/edit";
import { useDesignText } from "../messages";
import { useTextEdit } from "../../share/properties/useTextEdit";

// 共享画布已有的分级结果，避免每个模块都订阅连续缩放事件。
export const ShowContent = createContext(false);

// 已有正文的模块可直接编辑，空模块通过选中显示入口。
interface ContentProps {
    module: Module;
    selected: boolean;
}

// 缩小时保留文字占位，卸载输入框以结束编辑并释放焦点。
export function ModuleContent(props: ContentProps) {
    const visible = useContext(ShowContent);
    if (!visible) {
        if (!props.module.content.trim()) return null;
        return <pre className="module-content">{props.module.content}</pre>;
    }
    return (
        <ContentEditor
            module={props.module}
            selected={props.selected}
        />
    );
}

// 原生文本框负责光标、选择和文字级撤销，失焦或卸载时提交一次文档历史。
function ContentEditor(props: ContentProps) {
    const { module } = props;
    const text = useDesignText();
    const {
        handleFocus,
        handleBlur,
    } = useTextEdit();

    // 画布节点稍后才同步文档，输入期间先回显当前值，避免旧值回写打断光标和原生撤销。
    const [
        draft,
        setDraft,
    ] = useState<string>();

    // 保留用户输入的缩进和换行，自动折行只影响显示。
    function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
        const content = event.currentTarget.value;
        replaceModule(
            {
                ...module,
                content,
            },
            content,
        );
        setDraft(content);
    }

    // 离开正文后继续跟随文档版本，画布撤销和恢复的结果可以立即显示。
    function finishEditing() {
        handleBlur();
        setDraft(undefined);
    }

    // 双击正文时只选词，避免进入模块。
    function handleDoubleClick(event: MouseEvent<HTMLTextAreaElement>) {
        event.stopPropagation();
    }

    // 键盘聚焦时节点可能尚未选中。清空文字后仍保留输入框，直到失焦才收起。
    if (!props.selected && !module.content && draft === undefined) return null;
    return (
        <textarea
            className="module-content module-content-editor nodrag nopan"
            aria-label={text("content")}
            placeholder={text("addContent")}
            rows={1}
            spellCheck={false}
            value={draft ?? module.content}
            onFocus={handleFocus}
            onChange={handleChange}
            onBlur={finishEditing}
            onDoubleClick={handleDoubleClick}
        />
    );
}
