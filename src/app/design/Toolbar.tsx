// 面包屑只负责切换层级。常用命令位置固定，低频操作放在更多菜单。
import {
    ChevronRight,
    Plus,
    SlidersHorizontal,
} from "lucide-react";

import type { Module } from "../share/document";
import { Dropdown } from "../share/Dropdown";

import { useDesignText } from "./messages";

interface ToolbarProps {
    trail: Module[];
    selectedModuleId?: string;
    propertiesOpen: boolean;
    canDelete: boolean;
    onEnter: (id: string) => void;
    onAdd: () => void;
    onToggleProperties: () => void;
    onInterfaces: () => void;
    onDelete: () => void;
}

// 任何选中的单个模块都能进入，当前层的接口仍可单独编辑。
export function Toolbar(props: ToolbarProps) {
    const text = useDesignText();
    function handleRoot() {
        props.onEnter("");
    }
    function renderLevel(module: Module) {
        function handleEnter() {
            props.onEnter(module.id);
        }
        let name = module.name;
        if (!name) name = text("unnamedNode");
        return (
            <button
                key={module.id}
                title={name}
                onClick={handleEnter}
            >
                {name}
            </button>
        );
    }
    let parents, current, enter, interfaces;
    const last = props.trail[props.trail.length - 1];
    if (props.trail.length > 1) {
        const levels = props.trail.slice(
            0,
            -1,
        );
        parents = <Dropdown label={text("path")}>{levels.map(renderLevel)}</Dropdown>;
    }
    if (last) {
        current = (
            <>
                <ChevronRight size={14} />
                {renderLevel(last)}
            </>
        );
        interfaces = <button onClick={props.onInterfaces}>{text("interfaces")}</button>;
    }
    if (props.selectedModuleId) {
        const id = props.selectedModuleId;
        function handleEnter() {
            props.onEnter(id);
        }
        enter = <button onClick={handleEnter}>{text("enterModule")}</button>;
    }
    return (
        <div className="design-toolbar">
            <nav aria-label={text("root")}>
                <button
                    onClick={handleRoot}
                    title={text("root")}
                >
                    {text("root")}
                </button>
                {parents}
                {current}
            </nav>
            <div className="design-actions">
                <button
                    className="design-add"
                    onClick={props.onAdd}
                    title={text("addModule")}
                    aria-label={text("addModule")}
                >
                    <Plus size={16} />
                    <span>{text("addModule")}</span>
                </button>
                <button
                    onClick={props.onToggleProperties}
                    aria-pressed={props.propertiesOpen}
                    title={text("properties")}
                    aria-label={text("properties")}
                >
                    <SlidersHorizontal size={16} />
                </button>
                <Dropdown label={text("more")}>
                    {enter}
                    {interfaces}
                    <button
                        className="design-danger"
                        disabled={!props.canDelete}
                        onClick={props.onDelete}
                    >
                        {text("deleteSelected")}
                    </button>
                </Dropdown>
            </div>
        </div>
    );
}
