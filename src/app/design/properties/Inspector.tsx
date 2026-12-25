// 属性窗随当前编辑目标切换，不修改模块的选中状态。
import type {
    ChangeEvent,
    ReactNode,
    RefObject,
} from "react";

import type { Diagram } from "../../share/document";
import { PropertyWindow } from "../../share/properties/PropertyWindow";
import { useTextEdit } from "../../share/properties/useTextEdit";
import { commentConnection } from "../operations/edit";
import { useDesignText } from "../messages";

import { ModuleForm } from "./ModuleForm";

// 同一属性窗口内的文字字段按焦点分组，JSON 弹窗只在确认应用时修改文档。
function PropertyFields(props: { children: ReactNode }) {
    const {
        handleFocus,
        handleBlur,
    } = useTextEdit();

    return (
        <div
            onFocus={handleFocus}
            onBlur={handleBlur}
        >
            {props.children}
        </div>
    );
}

// 不同种类的对象允许有相同的编号。
export interface Target {
    kind: "module" | "edge";
    id: string;
}

// 没有单一目标时保留窗口，清空上一次的属性。
export function Inspector(props: {
    diagram: Diagram;
    target: Target | null;
    onClose: () => void;
    onRemoveEdge: () => void;
    panel: RefObject<HTMLElement | null>;
    onDelete: (id: string) => void;
}) {
    const text = useDesignText();
    const {
        target,
        diagram,
    } = props;
    if (!target) {
        return (
            <PropertyWindow
                element={props.panel}
                close={props.onClose}
            >
                <p className="design-hint">{text("choose")}</p>
            </PropertyWindow>
        );
    }
    let content;
    const { id, kind } = target;
    if (kind === "module") {
        const module = diagram.modules.find((m) => {
            return m.id === id;
        });
        if (!module) return null;
        function handleDelete() {
            props.onDelete(id);
        }
        content = (
            <ModuleForm
                module={module}
                types={diagram.types}
                onDelete={handleDelete}
            />
        );
    } else {
        const link = diagram.connections.find((c) => {
            return c.id === id;
        });
        if (!link) return null;
        function handleComment(e: ChangeEvent<HTMLTextAreaElement>) {
            commentConnection(
                id,
                e.target.value,
            );
        }
        function handleDelete() {
            props.onRemoveEdge();
        }
        content = (
            <>
                <label>
                    {text("link")} · {text("comment")}
                    <textarea
                        rows={4}
                        value={link.comment}
                        onChange={handleComment}
                    />
                </label>
                <button
                    className="design-danger"
                    onClick={handleDelete}
                >
                    {text("removeLink")}
                </button>
            </>
        );
    }
    return (
        <PropertyWindow
            element={props.panel}
            close={props.onClose}
        >
            <PropertyFields key={kind + id}>{content}</PropertyFields>
        </PropertyWindow>
    );
}
