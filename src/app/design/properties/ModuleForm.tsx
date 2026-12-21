// 模块与端口使用稳定编号关联，修改显示名称不影响已有连线。
import type { ChangeEvent } from "react";

import type {
    Module,
    DataType,
    Port,
} from "../../share/document";
import {
    addPort,
    deletePort,
    replaceModule,
    replacePort,
} from "../operations/edit";
import { portColor } from "../colors";
import { useDesignText } from "../messages";

import {
    Color,
    Extensions,
} from "./Fields";

// 每组只修改模块一侧的端口。
interface PortsProps {
    module: Module;
    types: DataType[];
    direction: "inputs" | "outputs";
}

// 添加端口时必须有可引用的类型。
function Ports(props: PortsProps) {
    const {
        module,
        types,
        direction,
    } = props;
    const text = useDesignText();
    function handleAdd() {
        if (!types.length) return;
        let name = text("input");
        if (direction === "outputs") name = text("output");
        addPort(
            module,
            direction,
            types[0],
            name,
        );
    }
    function renderPort(port: Port) {
        return (
            <PortForm
                key={port.id}
                port={port}
                module={module}
                types={types}
                direction={direction}
            />
        );
    }
    return (
        <section>
            <div className="design-section-title">
                <strong>
                    {text(direction)} ({module[direction].length})
                </strong>
                <button
                    disabled={!types.length}
                    aria-label={text("addPort") + " · " + text(direction)}
                    onClick={handleAdd}
                >
                    ＋
                </button>
            </div>
            {module[direction].map(renderPort)}
        </section>
    );
}

// 修改一个端口的声明，删除时同时清理关联连线。
function PortForm(props: PortsProps & { port: Port }) {
    const {
        port,
        module,
        direction,
        types,
    } = props;
    const text = useDesignText();
    function patch(fields: Partial<Port>) {
        replacePort(
            module,
            direction,
            {
                ...port,
                ...fields,
            },
            fields.name ?? fields.comment,
        );
    }
    function handleName(e: ChangeEvent<HTMLInputElement>) {
        patch({ name: e.target.value });
    }
    function handleType(e: ChangeEvent<HTMLSelectElement>) {
        patch({ typeId: e.target.value });
    }
    function handleComment(e: ChangeEvent<HTMLInputElement>) {
        patch({ comment: e.target.value });
    }
    function handleColor(color: string) {
        patch({ color });
    }
    function handleApply(extensions: Port["extensions"]) {
        patch({ extensions });
    }
    function handleDelete() {
        deletePort(
            module,
            port.id,
        );
    }
    function renderType(type: DataType) {
        let name = type.name;
        if (!name) name = text("unnamedType");
        return (
            <option
                key={type.id}
                value={type.id}
            >
                {name}
            </option>
        );
    }
    return (
        <div className="design-port">
            <div className="design-port-row">
                <input
                    aria-label={text("portName")}
                    value={port.name}
                    onChange={handleName}
                />
                <select
                    aria-label={text("type")}
                    value={port.typeId}
                    onChange={handleType}
                >
                    {types.map(renderType)}
                </select>
                <button
                    aria-label={text("removePort") + " " + port.name}
                    onClick={handleDelete}
                >
                    ×
                </button>
            </div>
            <details>
                <summary>{text("details")}</summary>
                <label>
                    {text("comment")}
                    <input
                        value={port.comment}
                        onChange={handleComment}
                    />
                </label>
                <Color
                    label={text("portColor")}
                    value={portColor(
                        port,
                        types.find((type) => {
                            return type.id === port.typeId;
                        }),
                    )}
                    onChange={handleColor}
                />
                <Extensions
                    value={port.extensions}
                    onApply={handleApply}
                />
            </details>
        </div>
    );
}

// 模块上下文改变时由外层按编号切换表单。
export function ModuleForm(props: {
    module: Module;
    types: DataType[];
    onDelete: () => void;
}) {
    const text = useDesignText();
    const {
        module,
        types,
    } = props;
    // 三个文本框都实时预览，历史只记录离开对应字段时的结果。
    function changeText(
        field: "name" | "comment" | "content",
        value: string,
    ) {
        replaceModule(
            {
                ...module,
                [field]: value,
            },
            value,
        );
    }
    // 同步模块名称。
    function handleName(e: ChangeEvent<HTMLInputElement>) {
        changeText(
            "name",
            e.target.value,
        );
    }
    // 同步模块注释。
    function handleComment(e: ChangeEvent<HTMLTextAreaElement>) {
        changeText(
            "comment",
            e.target.value,
        );
    }
    // 保存用户输入的原文和缩进，画布上的自动折行不写入文档。
    function handleContent(e: ChangeEvent<HTMLTextAreaElement>) {
        changeText(
            "content",
            e.target.value,
        );
    }
    function handleApply(extensions: Module["extensions"]) {
        replaceModule({
            ...module,
            extensions,
        });
    }
    let notice;
    if (!types.length) notice = <p>{text("noTypes")}</p>;
    return (
        <>
            <label>
                {text("name")}
                <input
                    value={module.name}
                    onChange={handleName}
                />
            </label>
            <label>
                {text("comment")}
                <textarea
                    rows={2}
                    value={module.comment}
                    onChange={handleComment}
                />
            </label>
            <label>
                {text("content")}
                <textarea
                    className="module-content-editor"
                    rows={5}
                    spellCheck={false}
                    value={module.content}
                    onChange={handleContent}
                />
            </label>
            <details>
                <summary>{text("moduleId")}</summary>
                <code>{module.id}</code>
            </details>
            <Extensions
                value={module.extensions}
                onApply={handleApply}
            />
            {notice}
            <Ports
                module={module}
                types={types}
                direction="inputs"
            />
            <Ports
                module={module}
                types={types}
                direction="outputs"
            />
            <button
                className="design-danger"
                onClick={props.onDelete}
            >
                {text("removeModule")}
            </button>
        </>
    );
}
