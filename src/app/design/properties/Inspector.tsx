// 属性窗随当前编辑目标切换，不修改模块的选中状态。
import type {
    ChangeEvent,
    RefObject,
} from "react";

import type { Diagram } from "../../share/document";
import { commentConnection } from "../operations/edit";
import { useDesignText } from "../messages";

import { PropertyWindow } from "./PropertyWindow";
import { TypeManager } from "./TypeManager";
import { ModuleForm } from "./ModuleForm";
import "./properties.css";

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
            <div key={key}>{content}</div>
        </PropertyWindow>
    );
}
