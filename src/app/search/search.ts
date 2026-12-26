// 只搜索文档声明的可见文字。位置、编号、扩展字段和引用的类型名称不参与匹配。
import type { Diagram } from "../share/document";
import type { Destination } from "../share/navigation";

export interface Match {
    target: Destination;
    field:
        | "name" | "comment" | "content"
        | "input" | "output" | "inputComment" | "outputComment"
        | "memberName" | "memberComment";
    line: number;
    before: string;
    found: string;
    after: string;
}

export interface Group {
    kind: "module" | "type" | "connection";
    id: string;
    matches: Match[];
}

// 同一字段每个命中行只列一次，保留命中处附近的文字，避免把整段正文复制进侧栏。
export function searchDocument(
    { modules, connections, types }: Pick<Diagram, "modules" | "connections" | "types">,
    query: string,
) {
    const groups: Group[] = [];
    if (!query.trim()) return groups;
    const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "iu");

    function find(group: Group, target: Destination, field: Match["field"], value: string) {
        if (!value || !pattern.test(value)) return;
        const lines = value.split(/\r\n?|\n/);
        // 按文本框的换行规则计算字符位置，CRLF 在界面里占一个字符。
        let offset = 0;
        for (let i = 0; i < lines.length; i++) {
            const row = lines[i];
            const lineStart = offset;
            offset += row.length + 1;
            const match = pattern.exec(row);
            if (!match) continue;
            const start = match.index;
            const end = start + match[0].length;
            const line = i + 1;
            group.matches.push({
                target: field === "content" && target.kind === "module"
                    ? { ...target, contentOffset: lineStart + start } : target,
                field, line,
                before: (start > 26 ? "…" : "") + row.slice(Math.max(0, start - 26), start),
                found: match[0],
                after: row.slice(end, end + 45) + (row.length > end + 45 ? "…" : ""),
            });
        }
    }

    for (const module of modules) {
        const target = { kind: "module", id: module.id } as const;
        const group: Group = { ...target, matches: [] };
        find(group, target, "name", module.name);
        find(group, target, "comment", module.comment);
        find(group, target, "content", module.content);
        for (const side of ["inputs", "outputs"] as const) {
            for (const port of module[side]) {
                const endpoint = { kind: "port", moduleId: module.id, id: port.id } as const;
                find(group, endpoint, side === "inputs" ? "input" : "output", port.name);
                find(group, endpoint, side === "inputs" ? "inputComment" : "outputComment", port.comment);
            }
        }
        if (group.matches.length) groups.push(group);
    }
    // 只遍历定义与直属成员，避免同一个声明在画布的每个展开位置重复命中。
    for (const type of types) {
        const target = { kind: "type", id: type.id } as const;
        const group: Group = { ...target, matches: [] };
        find(group, target, "name", type.name);
        find(group, target, "comment", type.comment);
        for (const [index, member] of type.members.entries()) {
            const reference = { kind: "member", typeId: type.id, index } as const;
            find(group, reference, "memberName", member.name);
            find(group, reference, "memberComment", member.comment);
        }
        if (group.matches.length) groups.push(group);
    }
    for (const link of connections) {
        const target = { kind: "connection", id: link.id } as const;
        const group: Group = { ...target, matches: [] };
        find(group, target, "comment", link.comment);
        if (group.matches.length) groups.push(group);
    }
    return groups;
}
