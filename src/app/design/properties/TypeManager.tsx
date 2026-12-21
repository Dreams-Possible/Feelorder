// 管理文档级类型目录，展示跨子图的引用数量。
import {
    useMemo,
    useState,
    type ChangeEvent,
} from "react";

import type {
    DataType,
    Diagram,
} from "../../share/document";
import {
    addType,
    deleteType,
    replaceType,
    typeUsage,
} from "../operations/edit";
import { useDesignText } from "../messages";
import { DEFAULT_PORT_COLOR } from "../colors";

import {
    Color,
    Extensions,
} from "./Fields";

// 只在模块或端口变更时重新统计引用。
export function TypeManager(props: { diagram: Diagram }) {
    const {
        types,
        modules,
    } = props.diagram;
    const usage = useMemo(
        () => {
            return typeUsage(modules);
        },
        [modules],
    );
    const text = useDesignText();
    const [
        active,
        setActive,
    ] = useState(types[0]?.id);
    const selected =
        types.find((t) => {
            return t.id === active;
        }) ?? types[0];
    function handleAdd() {
        setActive(addType(text("newType")));
    }
    function renderType(type: DataType) {
        function handleSelect() {
            setActive(type.id);
        }
        let name = type.name;
        if (!name) name = text("unnamedType");
        return (
            <button
                key={type.id}
                aria-pressed={type === selected}
                onClick={handleSelect}
            >
                {name}
            </button>
        );
    }
    let form;
    if (selected)
        form = (
            <TypeForm
                key={selected.id}
                item={selected}
                count={usage.get(selected.id) ?? 0}
            />
        );
    return (
        <>
            <div className="design-type-list">
                {types.map(renderType)}
                <button onClick={handleAdd}>＋ {text("addType")}</button>
            </div>
            {form}
        </>
    );
}

// 使用中的类型仍可更名和修改颜色，但不能删除。
function TypeForm(props: {
    item: DataType;
    count: number;
}) {
    const text = useDesignText();
    const {
        item,
        count,
    } = props;
    // 每次输入都同步类型名称，同一轮输入只产生一个历史版本。
    function handleName(e: ChangeEvent<HTMLInputElement>) {
        const name = e.target.value;
        replaceType(
            {
                ...item,
                name,
            },
            name,
        );
    }
    function handleColor(color: string) {
        replaceType({
            ...item,
            color,
        });
    }
    function handleApply(extensions: DataType["extensions"]) {
        replaceType({
            ...item,
            extensions,
        });
    }
    function handleDelete() {
        deleteType(item.id);
    }
    let color = item.color;
    if (!color) color = DEFAULT_PORT_COLOR;
    return (
        <>
            <label>
                {text("typeName")}
                <input
                    value={item.name}
                    onChange={handleName}
                />
            </label>
            <Color
                label={text("typeColor")}
                value={color}
                onChange={handleColor}
            />
            <details>
                <summary>{text("typeId")}</summary>
                <code>{item.id}</code>
            </details>
            <Extensions
                value={item.extensions}
                onApply={handleApply}
            />
            <p>
                {text("usage")} · {count}
            </p>
            <button
                className="design-danger"
                disabled={count > 0}
                onClick={handleDelete}
            >
                {text("removeType")}
            </button>
        </>
    );
}
