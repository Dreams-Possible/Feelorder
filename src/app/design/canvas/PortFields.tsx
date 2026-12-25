// 端口名和类型在画布上直接编辑，接线仍由旁边的圆点处理。
import { useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { ChevronDown } from "lucide-react";

import { DiagramData, type DataType, type Port } from "../../share/document";
import { navigate } from "../../share/navigation";
import { useTextEdit } from "../../share/properties/useTextEdit";
import { useDesignText } from "../messages";
import { replacePort } from "../operations/edit";

interface PortFieldsProps {
    moduleId: string;
    direction: "inputs" | "outputs";
    port: Port;
    types: ReadonlyMap<string, DataType>;
}

export function PortFields({ moduleId, direction, port, types }: PortFieldsProps) {
    const text = useDesignText();
    const { handleFocus, handleBlur } = useTextEdit();
    const [draft, setDraft] = useState<string>();
    const [expanded, setExpanded] = useState(false);
    const name = draft ?? port.name;
    const type = types.get(port.typeId);
    const label = type?.name || text("unnamedType");

    // 取文档中的最新对象，避免连续输入和画布节点的延迟更新覆盖其他属性。
    function patch(fields: { name: string } | { typeId: string }) {
        const owner = DiagramData.read()?.data.modules.find((item) => item.id === moduleId);
        const current = owner?.[direction].find((item) => item.id === port.id);
        if (!owner || !current) return;
        replacePort(owner, direction, { ...current, ...fields }, "name" in fields ? fields.name : undefined);
    }

    // 原生下拉在按下鼠标时展开。只为正在操作的端口挂载完整列表。
    function prepare(event: MouseEvent<HTMLSelectElement>) {
        if (event.button !== 0) return;
        if (event.ctrlKey) {
            event.preventDefault();
            return;
        }
        if (!expanded) flushSync(() => setExpanded(true));
    }

    function jump(event: MouseEvent<HTMLSelectElement>) {
        if (event.ctrlKey && type) navigate({ kind: "type", id: type.id });
    }

    return (
        <div
            className="port-fields nodrag nopan"
            onClick={(event) => event.stopPropagation()}
            onDoubleClick={(event) => event.stopPropagation()}
        >
            <input
                className="port-name"
                aria-label={text("portName")}
                placeholder={text("unnamedPort")}
                title={name || text("unnamedPort")}
                value={name}
                spellCheck={false}
                onFocus={handleFocus}
                onChange={({ target }) => {
                    setDraft(target.value);
                    patch({ name: target.value });
                }}
                onBlur={() => {
                    handleBlur();
                    setDraft(undefined);
                }}
            />
            <div className="port-type">
                <select
                    aria-label={text("type")}
                    aria-description={text("jumpType")}
                    title={label}
                    value={port.typeId}
                    onMouseDown={prepare}
                    onClick={jump}
                    onFocus={() => setExpanded(true)}
                    onBlur={() => setExpanded(false)}
                    onChange={({ target }) => patch({ typeId: target.value })}
                >
                    {expanded ? Array.from(types.values(), (item) => (
                        <option key={item.id} value={item.id}>{item.name || text("unnamedType")}</option>
                    )) : <option value={port.typeId}>{label}</option>}
                </select>
                <ChevronDown size={12} aria-hidden />
            </div>
        </div>
    );
}
