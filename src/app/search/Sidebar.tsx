// 切换活动会卸载侧栏，只保留当前文件的查询文字。匹配结果始终根据最新文档计算。
import { useMemo, useRef, useState } from "react";
import { Box, Cable, Search, Shapes, X } from "lucide-react";

import { useI18n } from "../../framework/i18n";
import { DiagramData, type Diagram } from "../share/document";
import { indexHierarchy, pathTo } from "../share/hierarchy";
import { navigate } from "../share/navigation";
import { useSearchText } from "./messages";
import { searchDocument, type Group, type Match } from "./search";

let lastQuery: { fileId: number; value: string } | undefined;

function SearchForm({ fileId, diagram }: { fileId: number; diagram: Diagram }) {
    const text = useSearchText();
    const input = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState(lastQuery?.fileId === fileId ? lastQuery.value : "");
    const [selected, setSelected] = useState("");
    const { modules, types, connections } = diagram;

    // 拖动、缩放和切换选区不会重新搜索。
    const groups = useMemo(
        () => searchDocument({ modules, types, connections }, query),
        [modules, types, connections, query],
    );
    const moduleIndex = useMemo(() => indexHierarchy(modules), [modules]);
    const typeNames = useMemo(() => new Map(types.map((type) => [type.id, type.name])), [types]);
    const links = useMemo(() => new Map(connections.map((link) => [link.id, link])), [connections]);

    function change(value: string) {
        lastQuery = { fileId, value };
        setQuery(value);
        setSelected("");
    }

    function renderMatch(match: Match) {
        const { target, field, line, before, found, after } = match;
        const key = target.kind === "member"
            ? [target.kind, target.typeId, target.index, field, line].join(":")
            : [target.kind, target.kind === "port" ? target.moduleId : "", target.id, field, line].join(":");
        function locate() {
            setSelected(key);
            navigate(target, fileId);
        }
        return (
            <button key={key} className="search-match" aria-current={selected === key} onClick={locate}>
                <span>{text(field)}{field === "content" ? " · " + line : ""}</span>
                <span>{before}<mark>{found}</mark>{after}</span>
            </button>
        );
    }

    function renderGroup({ kind, id, matches }: Group) {
        const Icon = kind === "module" ? Box : kind === "type" ? Shapes : Cable;
        const link = kind === "connection" ? links.get(id) : undefined;
        const names = kind === "type"
            ? [typeNames.get(id) || text("unnamed")]
            : pathTo(moduleIndex, link?.scopeId ?? id).map((item) => item.name || text("unnamed"));
        let title;
        if (link) {
            const source = moduleIndex.byId.get(link.from.moduleId)?.name || text("unnamed");
            const target = moduleIndex.byId.get(link.to.moduleId)?.name || text("unnamed");
            title = source + " → " + target;
        } else {
            title = names.pop();
        }
        const path = names.join(" › ");
        return (
            <section key={kind + id} className="search-group">
                <header title={[path, title].filter(Boolean).join(" › ")}>
                    <Icon size={15} aria-label={text(kind)} />
                    <strong>{title}</strong>
                    <span>{matches.length}</span>
                </header>
                {path && <p title={path}>{path}</p>}
                {matches.map(renderMatch)}
            </section>
        );
    }

    const count = groups.reduce((sum, group) => sum + group.matches.length, 0);
    return (
        <>
            <div className="search-tools">
                <div className="search-field">
                    <Search size={15} aria-hidden />
                    <input
                        ref={input}
                        autoFocus
                        value={query}
                        placeholder={text("placeholder")}
                        aria-label={text("placeholder")}
                        onChange={(event) => change(event.target.value)}
                    />
                    {query && (
                        <button aria-label={text("clear")} onClick={() => { change(""); input.current?.focus(); }}>
                            <X size={14} />
                        </button>
                    )}
                </div>
                <p role="status">
                    {!query.trim() ? text("hint") : count ? count + " " + text("count") : text("empty")}
                </p>
            </div>
            {groups.map(renderGroup)}
        </>
    );
}

export function SearchSidebar() {
    const { translate } = useI18n();
    const file = DiagramData.useDocument();
    return (
        <section className="search-sidebar">
            <h2>{translate("search")}</h2>
            {file ? <SearchForm key={file.id} fileId={file.id} diagram={file.data} /> :
                <p>{translate("search.noFile")}</p>}
        </section>
    );
}
