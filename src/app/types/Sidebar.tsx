// 侧栏只列出定义，重复引用不会生成额外的条目。
import { memo, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, File } from "lucide-react";

import { useI18n } from "../../framework/i18n";
import { Editor } from "../../workspace";
import { DiagramData, type DataType } from "../share/document";
import { typeCanvasId } from "../share/editors";
import { navigate } from "../share/navigation";
import { useTypeText } from "./messages";
import { useTypeView } from "./navigation";
import { TypeIcon, typeStyle } from "./TypeCard";

const TypeList = memo(function TypeList({ name, types }: { name: string; types: DataType[] }) {
    const text = useTypeText();
    const { selected, path } = useTypeView();
    const root = selected.split("/")[0] || path[path.length - 1]?.id;
    const [expanded, setExpanded] = useState(true);
    const row = useRef<HTMLButtonElement>(null);
    const Arrow = expanded ? ChevronDown : ChevronRight;

    useLayoutEffect(() => {
        if (root) setExpanded(true);
    }, [root]);
    useLayoutEffect(() => {
        row.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }, [root, expanded]);

    function locate(id: string) {
        navigate({ kind: "type", id });
    }
    return (
        <>
            <div className="type-row">
                <button aria-label={name} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                    <Arrow size={14} />
                </button>
                <button className="type-name" title={name} onClick={() => locate("")}>
                    <File size={15} /><span>{name}</span>
                </button>
            </div>
            {expanded && types.map((item) => {
                const label = item.name || text("unnamed");
                const active = root === item.id;
                return (
                    <div key={item.id} className="type-row" data-selected={active} style={typeStyle(item.color)}>
                        <button
                            className="type-name"
                            ref={active ? row : undefined}
                            title={label}
                            aria-pressed={active}
                            onClick={() => locate(item.id)}
                        >
                            <TypeIcon parent={item.members.length > 0} size={15} />
                            <span>{label}</span>
                        </button>
                    </div>
                );
            })}
        </>
    );
});

export function TypeSidebar() {
    const { translate } = useI18n();
    const file = DiagramData.useDocument();
    const text = useTypeText();
    useLayoutEffect(() => {
        if (DiagramData.read()) Editor.open(typeCanvasId);
    }, []);
    return (
        <section className="type-sidebar">
            <h2>{translate("types")}</h2>
            {file ? <TypeList key={file.id} name={file.name} types={file.data.types} /> :
                <p>{text("noFile")}</p>}
        </section>
    );
}
