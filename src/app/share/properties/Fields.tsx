// 模块、端口和类型共用的扩展对象及颜色编辑。
import {
    useState,
    useRef,
    type SyntheticEvent,
    type ChangeEvent,
} from "react";

import type { Module } from "../document";
import { usePropertyText } from "./messages";

// JSON 草稿只在用户确认后替换扩展字段，输入无效时保留原内容。
export function Extensions(props: {
    value: Module["extensions"];
    onApply: (value: Module["extensions"]) => void;
}) {
    const text = usePropertyText();
    const dialog = useRef<HTMLDialogElement>(null);
    const [
        draft,
        setDraft,
    ] = useState<string>();
    const [
        invalid,
        setInvalid,
    ] = useState(false);
    const [
        applied,
        setApplied,
    ] = useState(false);
    // 只在打开扩展编辑时生成原文，普通表单输入无需反复转换所有端口。
    const [
        original,
        setOriginal,
    ] = useState("");
    const dirty = draft !== undefined && draft !== original;

    function handleOpen() {
        const value = JSON.stringify(
            props.value,
            null,
            2,
        );
        setOriginal(value);
        setDraft(value);
        setApplied(false);
        setInvalid(false);
        dialog.current?.showModal();
    }
    function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
        setDraft(event.target.value);
        setInvalid(false);
    }
    function finish() {
        setDraft(undefined);
        dialog.current?.close();
    }
    // Escape 只关闭未改动的内容，放弃草稿必须由用户明确选择。
    function handleCancel(event: SyntheticEvent) {
        if (dirty) {
            event.preventDefault();
            return;
        }
        finish();
    }
    function handleApply() {
        if (draft === undefined) return;
        let next;
        try {
            next = JSON.parse(draft);
        } catch {
            setInvalid(true);
            return;
        }
        if (!next || typeof next !== "object" || Array.isArray(next)) {
            setInvalid(true);
            return;
        }
        // JSON 仅调整缩进或空白时，保留原扩展对象与恢复记录。
        if (JSON.stringify(next) !== JSON.stringify(props.value)) {
            props.onApply(next);
        }
        setApplied(true);
        finish();
    }
    let notice, done;
    if (invalid) notice = <span role="alert">{text("invalidJson")}</span>;
    else if (dirty) notice = <span role="status">{text("pending")}</span>;
    if (applied) done = <span role="status">{text("done")}</span>;
    return (
        <div className="design-extensions">
            <button onClick={handleOpen}>
                {text("extensions")} ({Object.keys(props.value).length})
            </button>
            {done}
            <dialog
                ref={dialog}
                className="design-json"
                onCancel={handleCancel}
                aria-label={text("extensions")}
            >
                <strong>{text("extensions")}</strong>
                <textarea
                    aria-label={text("extensions")}
                    rows={10}
                    spellCheck={false}
                    value={draft ?? ""}
                    onChange={handleChange}
                />
                {notice}
                <div>
                    <button onClick={finish}>{text("discard")}</button>
                    <button
                        className="design-apply"
                        onClick={handleApply}
                    >
                        {text("apply")}
                    </button>
                </div>
            </dialog>
        </div>
    );
}

// 清空覆盖值后重新继承类型色或默认色。
export function Color(props: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    showHex?: boolean;
}) {
    const text = usePropertyText();
    function handleChange(e: ChangeEvent<HTMLInputElement>) {
        props.onChange(e.target.value);
    }
    function handleReset() {
        props.onChange("");
    }
    return (
        <div className="design-color">
            <label>
                <span>{props.label}</span>
                <input
                    type="color"
                    value={props.value}
                    onChange={handleChange}
                />
                {props.showHex && <code>{props.value.toUpperCase()}</code>}
            </label>
            <button onClick={handleReset}>{text("reset")}</button>
        </div>
    );
}
