// 同一种卡片显示任意深度的类型。包含线随卡片绘制，不参与模块端口连接或文档保存。
import type { CSSProperties } from "react";
import type { Node, NodeProps } from "@xyflow/react";
import { Box, Boxes, Link2 } from "lucide-react";
import { defaultTypeColor } from "../share/properties/colors";
import type { TypeBox } from "./layout";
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
                    <g key={child.type.id}>
                        <path d={d} />
                        <circle cx={x} cy={y} r={2.5} />
                    </g>
                );
            })}
        </svg>
    );
}

export type TypeNode = Node<{ box: TypeBox; root: boolean; count: number }, "typeCard">;

export function TypeCard({ data, selected }: NodeProps<TypeNode>) {
    const text = useTypeText();
    const { box, root, count } = data;
    const { type, children, heading } = box;
    const { alias, comment } = type.extensions;
    const parent = children.length > 0;
    const name = type.name || text("unnamed");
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
                <TypeIcon parent={parent} size={parent ? 21 : 19} />
                <div className="type-label">
                    <span title={name}>{name}</span>
                    {!parent && typeof comment === "string" && comment && (
                        <small title={comment}>{comment}</small>
                    )}
                </div>
                {typeof alias === "string" && alias && <code title={alias}>{alias}</code>}
                {root && parent && box.width > 410 && (
                    <span className="type-refs"><Link2 size={16} />{count} {text("used")}</span>
                )}
            </div>
        </div>
    );
}
