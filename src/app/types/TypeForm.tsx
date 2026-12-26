// 类型定义和成员引用分别编辑。编辑引用不改动目标类型，编辑共享定义则更新所有展开位置。
import type { DataType } from "../share/document";
import { Color, Extensions } from "../share/properties/Fields";
import { defaultTypeColor } from "../share/properties/colors";
import { useTextEdit } from "../share/properties/useTextEdit";
import { useTypeText } from "./messages";
import { deleteMember, deleteType, replaceMember, replaceType } from "./operations";
import { TypeIcon, typeStyle } from "./TypeCard";

interface TypeFormProps {
    item: DataType;
    memberCount: number;
    portCount: number;
}

export function TypeForm({ item, memberCount, portCount }: TypeFormProps) {
    const text = useTypeText();
    const { handleFocus, handleBlur } = useTextEdit();
    const reason = portCount || memberCount ? text("inUse") : "";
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
            <label>
                {text("comment")}
                <textarea
                    rows={3}
                    value={item.comment}
                    onChange={({ target }) => replaceType({ ...item, comment: target.value }, target.value)}
                />
            </label>
            <Color
                label={text("color")}
                value={item.color || defaultTypeColor}
                showHex
                onChange={(color) => replaceType({ ...item, color })}
            />
            <p className="type-attribute">{text("usage")}<span>{portCount}</span></p>
            <p className="type-attribute">{text("references")}<span>{memberCount}</span></p>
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

interface MemberFormProps {
    owner: DataType;
    index: number;
    options: DataType[];
}

export function MemberForm({ owner, index, options }: MemberFormProps) {
    const text = useTypeText();
    const { handleFocus, handleBlur } = useTextEdit();
    const member = owner.members[index];
    return (
        <div className="type-form" onFocus={handleFocus} onBlur={handleBlur}>
            <p className="type-attribute">
                {text("owner")}
                <span style={typeStyle(owner.color)}>
                    <TypeIcon parent />{owner.name || text("unnamed")}
                </span>
            </p>
            <label>
                {text("alias")}
                <input
                    value={member.name}
                    onChange={({ target }) => replaceMember(owner.id, index, { ...member, name: target.value }, target.value)}
                />
            </label>
            <label>
                {text("reference")}
                <select
                    value={member.id}
                    onChange={({ target }) => replaceMember(owner.id, index, { ...member, id: target.value })}
                >
                    {options.map((type) => <option key={type.id} value={type.id}>{type.name || text("unnamed")}</option>)}
                </select>
            </label>
            <label>
                {text("memberComment")}
                <textarea
                    rows={3}
                    value={member.comment}
                    onChange={({ target }) => replaceMember(owner.id, index, { ...member, comment: target.value }, target.value)}
                />
            </label>
            <button className="design-danger" onClick={() => deleteMember(owner.id, index)}>
                {text("removeMember")}
            </button>
        </div>
    );
}
