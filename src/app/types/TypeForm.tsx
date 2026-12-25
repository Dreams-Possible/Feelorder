// 类型属性复用模块的浮窗、颜色取值和 JSON 草稿编辑。普通输入失焦后记一次历史。
import type { DataType } from "../share/document";
import { Color, Extensions } from "../share/properties/Fields";
import { defaultTypeColor } from "../share/properties/colors";
import { useTextEdit } from "../share/properties/useTextEdit";
import { useTypeText } from "./messages";
import { deleteType, replaceType } from "./operations";
import { TypeIcon, typeStyle } from "./TypeCard";

interface TypeFormProps {
    item: DataType;
    parent?: DataType;
    hasChildren: boolean;
    count: number;
}

export function TypeForm({ item, parent, hasChildren, count }: TypeFormProps) {
    const text = useTypeText();
    const { handleFocus, handleBlur } = useTextEdit();
    const color = item.color || defaultTypeColor;
    const reason = count ? text("inUse") : hasChildren ? text("hasChildren") : "";
    const fields = Object.entries(item.extensions);

    return (
        <div className="type-form" onFocus={handleFocus} onBlur={handleBlur}>
            <label>
                {text("name")}
                <input
                    value={item.name}
                    onChange={({ target }) => replaceType({ ...item, name: target.value }, target.value)}
                />
            </label>
            <Color
                label={text("color")}
                value={color}
                showHex
                onChange={(color) => replaceType({ ...item, color })}
            />
            <p className="type-attribute">
                {text("parent")}
                {parent ? (
                    <span style={typeStyle(parent.color)}>
                        <TypeIcon parent />{parent.name || text("unnamed")}
                    </span>
                ) : <span>{text("root")}</span>}
            </p>
            <p className="type-attribute">{text("usage")}<span>{count}</span></p>
            <details>
                <summary>{text("id")}</summary>
                <code>{item.id}</code>
            </details>
            <Extensions
                value={item.extensions}
                onApply={(extensions) => replaceType({ ...item, extensions })}
            />
            {!!fields.length && (
                <dl className="type-fields">
                    {fields.map(([key, value]) => (
                        <div key={key}>
                            <dt>{key}</dt>
                            <dd>{typeof value === "string" ? value : JSON.stringify(value)}</dd>
                        </div>
                    ))}
                </dl>
            )}
            <button
                className="design-danger"
                title={reason}
                disabled={!!reason}
                onClick={() => deleteType(item.id)}
            >
                {text("remove")}
            </button>
            {reason && <small>{reason}</small>}
        </div>
    );
}
