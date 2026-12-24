// 树只展开当前可见的层级。箭头控制展开，名称负责定位。
import {
    memo,
    useLayoutEffect,
    useRef,
    useState,
    useMemo,
    type CSSProperties,
} from "react";
import {
    Box,
    Boxes,
    ChevronRight,
    ChevronDown,
    File,
} from "lucide-react";

import { Editor } from "../../workspace";
import type { Module } from "../share/document";

import { useDesignText } from "./messages";
import { canvasId, navigate } from "./navigation";
import { groupModules } from "./hierarchy";
import { useTreeRow } from "./treeSelection";

interface BranchProps {
    fileId: number;
    depth: number;
    name: string;
    groups: ReturnType<typeof groupModules>;
    module?: Module;
}

// 每行只订阅自己的选中状态。折叠时卸载后代，定位深层节点时一次展开整条父链。
const Branch = memo(function Branch(props: BranchProps) {
    const text = useDesignText();
    const { module, fileId, groups, depth } = props;
    const id = module?.id ?? "";
    const state = useTreeRow(fileId, id);
    const row = useRef<HTMLDivElement>(null);
    const [expanded, setExpanded] = useState(!module || (state.reveal && !state.selected));
    const children = groups.get(id);
    const name = props.name || text("unnamedNode");

    // 只响应新的定位请求，不强制保持展开，也不把键盘焦点从画布移到树上。
    useLayoutEffect(() => {
        if (!state.reveal) return;
        if (state.selected) {
            row.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
        } else {
            setExpanded(true);
        }
    }, [state]);

    function locate() {
        navigate({ fileId, moduleId: module?.id });
        Editor.open(canvasId);
    }
    function handleToggle() {
        setExpanded(!expanded);
    }
    function renderChild(child: Module) {
        return (
            <Branch
                key={child.id}
                fileId={fileId}
                name={child.name}
                groups={groups}
                module={child}
                depth={depth + 1}
            />
        );
    }

    let Icon = File;
    if (module) Icon = module.subgraph ? Boxes : Box;
    let control, content;
    if (children) {
        const Arrow = expanded ? ChevronDown : ChevronRight;
        const label = expanded ? text("collapse") : text("expand");
        control = (
            <button
                className="design-toggle"
                aria-expanded={expanded}
                aria-label={label + " " + name}
                onClick={handleToggle}
            >
                <Arrow size={14} />
            </button>
        );
        if (expanded) content = children.map(renderChild);
    } else if (!module) content = <p>{text("empty")}</p>;
    return (
        <>
            <div
                ref={row}
                className="design-tree-row"
                data-selected={state.selected}
                style={{ "--tree-depth": depth } as CSSProperties}
            >
                {control}
                <button
                    className="design-leaf"
                    title={name}
                    aria-pressed={module ? state.selected : undefined}
                    onClick={locate}
                >
                    <Icon size={14} aria-hidden={true} />
                    <span>{name}</span>
                </button>
            </div>
            {content}
        </>
    );
});

// 只在模块内容发生变化时重建层级，平移和改变布局沿用同一份索引。
export const ModuleTree = memo(function ModuleTree(props: {
    fileId: number;
    name: string;
    modules: Module[];
}) {
    const groups = useMemo(
        () => {
            return groupModules(props.modules);
        },
        [props.modules],
    );
    return (
        <Branch
            fileId={props.fileId}
            depth={0}
            name={props.name}
            groups={groups}
        />
    );
});
