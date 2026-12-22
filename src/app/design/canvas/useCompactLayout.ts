// 标题和概览共用真实换行结果。只保留各段高度，画布平移后再次挂载也能复用。
import {
    useContext,
    useLayoutEffect,
    useRef,
    useState,
} from "react";
import { useStore } from "@xyflow/react";

import type { Module } from "../../share/document";
import { ShowContent } from "./ModuleContent";

interface TextLayout {
    module: Module;
    width: number;
    heading: number;
    content: number;
    inputs: number[];
    outputs: number[];
}

// 每个不可变模块只留最近一次宽度，文档和历史释放后缓存随之回收。
const layouts = new WeakMap<Module, TextLayout>();

// 端口均分多余空间前的高度由文字决定。直接记录整行高度会把多余空间算两次。
function labelHeights(root: HTMLElement, column: string) {
    return Array.from(
        root.querySelectorAll<HTMLElement>(column + " .port-label"),
        (label) => label.offsetHeight,
    );
}

// 只在首次展示或内容、宽度变化时排版文字。拉伸过程中沿用真实文字，结束后再测量。
export function useCompactLayout(id: string, module: Module) {
    const root = useRef<HTMLDivElement>(null);
    const full = useContext(ShowContent);
    // 取实际设置的宽度，避免用上一帧测得的整数宽度判断折行。
    const width = useStore((state) => {
        if (full) return;
        const node = state.nodeLookup.get(id);
        if (!node?.resizing) return node?.width;
    });
    const [last, remember] = useState(() => layouts.get(module));
    const layout = last?.module === module && last.width === width ? last : undefined;

    useLayoutEffect(() => {
        const node = root.current;
        if (!node || layout || !width) return;
        // 等浏览器完成排版再统一读高度。隐藏标签页的零尺寸不能写入缓存。
        const observer = new ResizeObserver(([entry]) => {
            if (!entry.contentRect.width) return;
            observer.disconnect();
            const measured = {
                module,
                width,
                heading: node.querySelector<HTMLElement>(".module-heading")!.offsetHeight,
                content: node.querySelector<HTMLElement>("pre.module-content")?.offsetHeight ?? 0,
                inputs: labelHeights(node, ".inputs"),
                outputs: labelHeights(node, ".outputs"),
            };
            layouts.set(module, measured);
            remember(measured);
        });
        observer.observe(node);
        return () => observer.disconnect();
    }, [layout, module, width]);
    return { root, layout };
}
