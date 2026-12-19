// 树只展开当前可见的层级。箭头控制展开，名称负责定位。
import {
    memo,
    useState,
    useMemo,
} from "react";
import {
    Box,
    Boxes,
    ChevronRight,
    ChevronDown,
    File,
} from "lucide-react";

import { useWorkspace } from "../../workspace";
import type { Module } from "../share/document";

import { useDesignText } from "./messages";
import { navigate } from "./navigation";
import { groupModules } from "./hierarchy";

interface BranchProps {
    fileId: number;
    name: string;
    groups: ReturnType<typeof groupModules>;
    module?: Module;
}

// 每个分支保留自己的展开状态，关闭时不挂载后代。
function Branch(props: BranchProps) {
    const text = useDesignText();
    const { openEditor } = useWorkspace();
    const [
        expanded,
        setExpanded,
    ] = useState(!props.module);
    const children = props.groups.get(props.module?.id ?? "");
    function handleToggle() {
        setExpanded(!expanded);
    }
    function locate(module?: Module) {
        navigate({
            fileId: props.fileId,
            moduleId: module?.id,
        });
        openEditor("design.canvas");
    }
    // 所有层级共用同一种名称按钮，只有分支额外提供展开操作。
    function renderName(
        name: string,
        module?: Module,
    ) {
        let Icon = File;
        if (module) Icon = Box;
        if (module?.subgraph) Icon = Boxes;
        function handleLocate() {
            locate(module);
        }
        return (
            <button
                className="design-leaf"
                title={name}
                onClick={handleLocate}
            >
                <Icon
                    size={14}
                    aria-hidden={true}
                />
                <span>{name}</span>
            </button>
        );
    }
    // 叶子只提供定位按钮，不需要单独订阅工作区或维护展开状态。
    function renderChild(module: Module) {
        let name = module.name;
        if (!name) name = text("unnamedNode");
        if (!props.groups.has(module.id)) {
            return (
                <div
                    className="design-tree-row"
                    key={module.id}
                >
                    {renderName(
                        name,
                        module,
                    )}
                </div>
            );
        }
        return (
            <Branch
                key={module.id}
                fileId={props.fileId}
                name={name}
                groups={props.groups}
                module={module}
            />
        );
    }
    let control, content;
    if (children) {
        let Arrow = ChevronRight;
        let label = text("expand");
        if (expanded) {
            Arrow = ChevronDown;
            label = text("collapse");
            content = <div className="design-children">{children.map(renderChild)}</div>;
        }
        control = (
            <button
                className="design-toggle"
                aria-expanded={expanded}
                aria-label={label + " " + props.name}
                onClick={handleToggle}
            >
                <Arrow size={14} />
            </button>
        );
    } else if (!props.module) content = <p>{text("empty")}</p>;
    return (
        <>
            <div className="design-tree-row">
                {control}
                {renderName(
                    props.name,
                    props.module,
                )}
            </div>
            {content}
        </>
    );
}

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
            name={props.name}
            groups={groups}
        />
    );
});
