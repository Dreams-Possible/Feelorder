// 属性窗随当前编辑目标切换，不修改模块的选中状态。
import {
    useLayoutEffect,
    useRef,
    type ChangeEvent,
    type FocusEvent,
    type ReactNode,
    type RefObject,
} from "react";

import {
    DiagramData,
    type Diagram,
} from "../../share/document";
import { commentConnection } from "../operations/edit";
import { useDesignText } from "../messages";

import { PropertyWindow } from "./PropertyWindow";
import { TypeManager } from "./TypeManager";
import { ModuleForm } from "./ModuleForm";
import "./properties.css";

// 同一属性窗口内的文字字段按焦点分组，JSON 弹窗只在确认应用时修改文档。
function PropertyFields(props: { children: ReactNode }) {
    const finish = useRef<(() => void) | null>(null);

    // 失焦和卸载可能先后发生，同一次输入只结算一次。
    function handleBlur() {
        const end = finish.current;
        finish.current = null;
        end?.();
    }

    // 只跟踪实时写入文档的文本框，颜色、下拉选择和 JSON 草稿独立处理。
    function handleFocus(event: FocusEvent<HTMLDivElement>) {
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

    // 切换对象或关闭编辑器时，浏览器可能不再派发失焦事件。
    useLayoutEffect(
        function watchFields() {
            return handleBlur;
        },
        [],
    );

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
export type Target =
    | {
          kind: "module" | "edge";
          id: string;
      }
    | { kind: "types" };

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
    let key: string = target.kind;
    if (target.kind === "types") {
        content = <TypeManager diagram={diagram} />;
    } else if (target.kind === "module") {
        const id = target.id;
        const module = diagram.modules.find((m) => {
            return m.id === id;
        });
        if (!module) return null;
        function handleDelete() {
            props.onDelete(id);
        }
        key += id;
        content = (
            <ModuleForm
                module={module}
                types={diagram.types}
                onDelete={handleDelete}
            />
        );
    } else {
        const id = target.id;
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
        key += id;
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
            <PropertyFields key={key}>{content}</PropertyFields>
        </PropertyWindow>
    );
}
