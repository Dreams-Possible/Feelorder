// 面包屑只负责切换层级。常用命令位置固定，低频操作放在更多菜单。
import {
    useState,
    useEffect,
    useRef,
    type KeyboardEvent,
    type ReactNode,
} from "react";
import {
    ChevronRight,
    Ellipsis,
    Plus,
    SlidersHorizontal,
    Shapes,
} from "lucide-react";

import type { Module } from "../share/document";

import { useDesignText } from "./messages";

interface ToolbarProps {
    trail: Module[];
    selectedCount: number;
    group?: Module;
    canInspect: boolean;
    canDelete: boolean;
    onEnter: (id: string) => void;
    onAdd: () => void;
    onTypes: () => void;
    onProperties: () => void;
    onWrap: () => void;
    onUnwrap: () => void;
    onInterfaces: () => void;
    onDelete: () => void;
}

// 菜单打开期间才监听外部点击，关闭后释放监听。
function Dropdown(props: {
    label: string;
    children: ReactNode;
}) {
    const [
        open,
        setOpen,
    ] = useState(false);
    const container = useRef<HTMLDivElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    function close() {
        setOpen(false);
    }
    function toggle() {
        setOpen(!open);
    }
    useEffect(
        () => {
            if (!open) return;
            function handleOutside(event: Event) {
                if (event.target instanceof Node && !container.current?.contains(event.target))
                    close();
            }
            document.addEventListener(
                "pointerdown",
                handleOutside,
                true,
            );
            document.addEventListener(
                "focusin",
                handleOutside,
            );
            return function release() {
                document.removeEventListener(
                    "pointerdown",
                    handleOutside,
                    true,
                );
                document.removeEventListener(
                    "focusin",
                    handleOutside,
                );
            };
        },
        [open],
    );
    function handleKey(event: KeyboardEvent) {
        if (event.key === "Escape") {
            close();
            button.current?.focus();
        }
    }
    let menu;
    if (open)
        menu = (
            <div
                className="design-dropdown"
                onClick={close}
            >
                {props.children}
            </div>
        );
    return (
        <div
            className="design-popover"
            ref={container}
            onKeyDown={handleKey}
        >
            <button
                ref={button}
                title={props.label}
                aria-label={props.label}
                aria-expanded={open}
                onClick={toggle}
            >
                <Ellipsis size={16} />
            </button>
            {menu}
        </div>
    );
}

// 固定常用入口，仅在选中对应目标后允许执行封装和删除。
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
    if (props.group) {
        const id = props.group.id;
        function handleEnter() {
            props.onEnter(id);
        }
        enter = <button onClick={handleEnter}>{text("enterSubgraph")}</button>;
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
                    onClick={props.onProperties}
                    disabled={!props.canInspect}
                    title={text("properties")}
                    aria-label={text("properties")}
                >
                    <SlidersHorizontal size={16} />
                </button>
                <button
                    onClick={props.onTypes}
                    title={text("types")}
                    aria-label={text("types")}
                >
                    <Shapes size={16} />
                </button>
                <Dropdown label={text("more")}>
                    {enter}
                    {interfaces}
                    <button
                        disabled={!props.selectedCount}
                        onClick={props.onWrap}
                    >
                        {text("wrap")}
                    </button>
                    <button
                        disabled={!props.group}
                        onClick={props.onUnwrap}
                    >
                        {text("unwrap")}
                    </button>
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
