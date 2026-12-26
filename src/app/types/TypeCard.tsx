// 同一种卡片显示任意深度的类型。包含线随卡片绘制，不参与模块端口连接或文档保存。
import type { CSSProperties } from "react";
import type { Node, NodeProps } from "@xyflow/react";
import { Box, Boxes, Link2 } from "lucide-react";
import { defaultTypeColor } from "../share/properties/colors";
import type { TypeBox } from "./layout";
import { useTextEdit } from "../share/properties/useTextEdit";
import { selectType } from "./navigation";
import { replaceMember, replaceType } from "./operations";
import { useTypeText } from "./messages";

export function typeStyle(color: string) {
    return { "--type-color": color || defaultTypeColor } as CSSProperties;
}

export function TypeIcon({ parent, size = 16 }: { parent: boolean; size?: number }) {
    const Icon = parent ? Boxes : Box;
    return <Icon size={size} strokeWidth={1.85} color="var(--type-ink)" aria-hidden />;
}

// 分叉线只连接本框内的直属子项，卡片随父级一起缩放，不需要额外的 React Flow 端口。
function Branches({ box }: { box: TypeBox }) {
    const { children, width, height, heading, horizontal } = box;
    const stem = horizontal ? width / 2 : children[0].x / 2;
    const junction = heading + 14;
    const middle = (child: TypeBox) =>
        child.y + (child.children.length ? child.heading : child.height) / 2;
    const end = horizontal ? junction : middle(children[children.length - 1]) - 8;
    return (
        <svg className="type-lines" width={width} height={height} aria-hidden>
            <path d={`M${stem} ${heading} V${end}`} />
            {children.map((child, i) => {
                let x = child.x, y = middle(child), d: string;
                if (horizontal) {
                    x += child.width / 2;
                    y = child.y;
                    d = `M${stem} ${junction} H${x + (i === 0 ? 7 : -7)} Q${x} ${junction} ${x} ${junction + 7} V${y}`;
                } else if (i === children.length - 1) {
                    d = `M${stem} ${end} Q${stem} ${y} ${stem + 8} ${y} H${x}`;
                } else {
                    d = `M${stem} ${y} H${x}`;
                }
                return (
                    <g key={i}>
                        <path d={d} />
                        <circle cx={x} cy={y} r={2.5} />
                    </g>
                );
            })}
        </svg>
    );
}

export type TypeNode = Node<{ box: TypeBox; root: boolean; count: number; compact: boolean }, "typeCard">;

// 只修改当前声明。不同展开路径若指向同一声明，会同时读到新的别名和注释。
function CardText({ id, box, selected }: { id: string; box: TypeBox; selected: boolean }) {
    const text = useTypeText();
    const { handleFocus, handleBlur } = useTextEdit();
    const { type, reference } = box;
    const member = reference?.owner.members[reference.index];
    const item = member ?? type;
    const typeName = type.name || text("unnamed");

    function change(field: "name" | "comment", value: string) {
        if (member && reference) {
            replaceMember(reference.owner.id, reference.index, { ...member, [field]: value }, value);
        } else {
            replaceType({ ...type, [field]: value }, value);
        }
    }

    return (
        <>
            <div
                className="type-label"
                onFocus={(event) => {
                    selectType(id);
                    handleFocus(event);
                }}
                onBlur={handleBlur}
            >
                <input
                    className="type-name-field nodrag nopan"
                    aria-label={text(member ? "alias" : "name")}
                    value={item.name}
                    placeholder={member && selected ? text("alias") : typeName}
                    title={item.name || typeName}
                    spellCheck={false}
                    onChange={({ target }) => change("name", target.value)}
                    onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur();
                    }}
                />
                {(selected || item.comment) && (
                    <textarea
                        className="type-comment-field nodrag nopan"
                        aria-label={text(member ? "memberComment" : "comment")}
                        placeholder={text(member ? "memberComment" : "comment")}
                        title={item.comment}
                        value={item.comment}
                        rows={1}
                        spellCheck={false}
                        onChange={({ target }) => change("comment", target.value)}
                    />
                )}
            </div>
            {member && (member.name || selected) && <code title={typeName}>{typeName}</code>}
        </>
    );
}

export function TypeCard({ id, data, selected }: NodeProps<TypeNode>) {
    const text = useTypeText();
    const { box, root, count, compact } = data;
    const { type, children, heading } = box;
    const parent = children.length > 0;
    const member = box.reference?.owner.members[box.reference.index];
    return (
        <div
            className="type-card"
            data-parent={parent}
            data-root={root}
            data-selected={selected}
            style={typeStyle(type.color)}
        >
            {parent && <Branches box={box} />}
            <div className="type-band" style={{ height: parent ? heading : "100%" }}>
                <TypeIcon parent={type.members.length > 0} size={parent ? 21 : 19} />
                {compact ? (
                    <span className="type-summary">{member?.name || type.name || text("unnamed")}</span>
                ) : (
                    <CardText id={id} box={box} selected={selected} />
                )}
                {!compact && !parent && type.members.length > 0 && (
                    <span className="type-refs">{type.members.length} {text("members")}</span>
                )}
                {!compact && root && parent && box.width > 410 && (
                    <span className="type-refs"><Link2 size={16} />{count} {text("used")}</span>
                )}
            </div>
        </div>
    );
}
