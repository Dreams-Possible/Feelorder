// 文件名回到全部类型，单击类型名定位，箭头只控制树中的展开状态。
import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, File } from "lucide-react";

import { useI18n } from "../../framework/i18n";
import { Editor } from "../../workspace";
import { DiagramData, type DataType } from "../share/document";
import { typeCanvasId } from "../share/editors";
import { indexTypes, typePath } from "./hierarchy";
import { useTypeText } from "./messages";
import { enterType, revealType, useTypeView } from "./navigation";
import { TypeIcon, typeStyle } from "./TypeCard";

const TypeTree = memo(function TypeTree({ name, types }: { name: string; types: DataType[] }) {
    const text = useTypeText();
    const view = useTypeView();
    const index = useMemo(() => indexTypes(types), [types]);
    const [folded, setFolded] = useState(new Set<string>());
    const selectedRow = useRef<HTMLDivElement>(null);

    // 只在收到新选区时展开祖先，用户仍可以手动折叠已选中的分支。
    useLayoutEffect(() => {
        if (!view.selected) return;
        setFolded((current) => {
            if (!current.size) return current;
            const next = new Set(current);
            next.delete("");
            for (const id of view.path) next.delete(id);
            for (const id of typePath(index, view.selected).slice(0, -1)) next.delete(id);
            return next.size === current.size ? current : next;
        });
    }, [view]);

    useLayoutEffect(() => {
        selectedRow.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }, [view, folded]);

    const rows = [];
    const stack = [{ id: "", depth: 0 }];
    while (stack.length) {
        const { id, depth } = stack.pop()!;
        const item = index.byId.get(id);
        const label = item ? item.name || text("unnamed") : name;
        const children = index.children.get(id);
        const expanded = !folded.has(id);
        const selected = !!id && view.selected === id;
        const Arrow = expanded ? ChevronDown : ChevronRight;
        if (expanded && children) {
            for (let i = children.length - 1; i >= 0; i--) {
                stack.push({ id: children[i].id, depth: depth + 1 });
            }
        }
        function toggle() {
            const next = new Set(folded);
            if (expanded) next.add(id);
            else next.delete(id);
            setFolded(next);
        }
        function locate() {
            if (id) revealType(id, index);
            else enterType(index, "");
            Editor.open(typeCanvasId);
        }
        rows.push(
            <div
                key={id}
                className="type-row"
                ref={selected ? selectedRow : undefined}
                data-selected={selected}
                style={{ ...typeStyle(item?.color ?? ""), paddingLeft: 6 + depth * 16 }}
            >
                {children && (
                    <button onClick={toggle} aria-expanded={expanded} aria-label={label}>
                        <Arrow size={14} />
                    </button>
                )}
                <button className="type-name" title={label} onClick={locate} aria-pressed={selected}>
                    {item ? <TypeIcon parent={!!children} size={15} /> : <File size={15} />}
                    <span>{label}</span>
                </button>
            </div>,
        );
    }
    return rows;
});

export function TypeSidebar() {
    const { translate } = useI18n();
    const file = DiagramData.useDocument();
    const text = useTypeText();
    // 仅切入活动时打开标签。编辑内容或切换到其他标签不会再次抢占焦点。
    useLayoutEffect(() => {
        if (DiagramData.read()) Editor.open(typeCanvasId);
    }, []);
    return (
        <section className="type-sidebar">
            <h2>{translate("types")}</h2>
            {file ? <TypeTree key={file.id} name={file.name} types={file.data.types} /> :
                <p>{text("noFile")}</p>}
        </section>
    );
}
