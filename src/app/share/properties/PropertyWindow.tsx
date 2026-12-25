// 每次打开属性窗时重新测量可用区域，位置和尺寸只在本次打开期间有效。
import {
    useLayoutEffect,
    useRef,
    useState,
    type KeyboardEvent,
    type CSSProperties,
    type ReactNode,
    type RefObject,
    type PointerEvent,
} from "react";

import { usePropertyText } from "./messages";
import "./properties.css";

// 浮窗几何参数统一管理，实际尺寸始终受当前工作区约束。
const windowSize = {
    // 首次打开属性窗时的宽度。
    preferredWidth: 320,
    // 手动缩小时保留表单所需的宽度。
    minWidth: 240,
    // 手动缩小时保留标题和部分表单的高度。
    minHeight: 160,
    // 浮窗与编辑区边缘之间的留白。
    gap: 12,
};
type Rect = {
    x: number;
    y: number;
    width: number;
    height: number;
};
type Bounds = {
    left: number;
    top: number;
    right: number;
    bottom: number;
};
export function PropertyWindow({
    children,
    title,
    element,
    close,
}: {
    children: ReactNode;
    title?: string;
    element: RefObject<HTMLElement | null>;
    close: () => void;
}) {
    const text = usePropertyText();

    const bounds = useRef<Bounds>({
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
    });
    const [
        rect,
        setRect,
    ] = useState<Rect | null>(null);
    const [
        resized,
        setResized,
    ] = useState(false);
    const gesture = useRef<{
        mode: "move" | "resize";
        x: number;
        y: number;
        rect: Rect;
    } | null>(null);

    // 同时限制宽高与位置，窗口缩小时也保证整个浮窗处于可见工作区。
    function constrain(value: Rect): Rect {
        const b = bounds.current;
        const availableWidth = Math.max(
            0,
            b.right - b.left,
        );
        const availableHeight = Math.max(
            0,
            b.bottom - b.top,
        );
        const width = Math.min(
            availableWidth,
            Math.max(
                Math.min(
                    windowSize.minWidth,
                    availableWidth,
                ),
                value.width,
            ),
        );
        const height = Math.min(
            availableHeight,
            Math.max(
                Math.min(
                    windowSize.minHeight,
                    availableHeight,
                ),
                value.height,
            ),
        );
        return {
            width,
            height,
            x: Math.max(
                b.left,
                Math.min(
                    b.right - width,
                    value.x,
                ),
            ),
            y: Math.max(
                b.top,
                Math.min(
                    b.bottom - height,
                    value.y,
                ),
            ),
        };
    }
    useLayoutEffect(
        () => {
            const workspace = element.current?.parentElement;
            if (!workspace) return;
            // 交集处理浏览器缩放、工作区调整和小窗口，避免沿用固定 top/max-height。
            const measure = () => {
                const box = workspace.getBoundingClientRect();
                const viewport = window.visualViewport;
                const left = Math.max(
                    box.left,
                    viewport?.offsetLeft ?? 0,
                );
                const top = Math.max(
                    box.top,
                    viewport?.offsetTop ?? 0,
                );
                const right = Math.min(
                    box.right,
                    (viewport?.offsetLeft ?? 0) + (viewport?.width ?? window.innerWidth),
                );
                const bottom = Math.min(
                    box.bottom,
                    (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight),
                );
                const gap = Math.min(
                    windowSize.gap,
                    Math.max(
                        0,
                        (right - left) / 4,
                    ),
                    Math.max(
                        0,
                        (bottom - top) / 4,
                    ),
                );
                bounds.current = {
                    left: left - box.left + gap,
                    top: top - box.top + gap,
                    right: Math.max(
                        left,
                        right - gap,
                    ) - box.left,
                    bottom: Math.max(
                        top,
                        bottom - gap,
                    ) - box.top,
                };
                gesture.current = null;
                setRect((previous) => {
                    return constrain(
                        previous ?? {
                            x: bounds.current.right - windowSize.preferredWidth,
                            y: bounds.current.top,
                            width: windowSize.preferredWidth,
                            height: windowSize.minHeight,
                        },
                    );
                });
            };
            measure();
            const observer = new ResizeObserver(measure);
            observer.observe(workspace);
            window.addEventListener(
                "resize",
                measure,
            );
            window.visualViewport?.addEventListener(
                "resize",
                measure,
            );
            return () => {
                observer.disconnect();
                window.removeEventListener(
                    "resize",
                    measure,
                );
                window.visualViewport?.removeEventListener(
                    "resize",
                    measure,
                );
            };
        },
        [],
    );

    // 指针捕获保证拖出手柄仍可完成操作，鼠标释放后不留下持久化数据。
    function begin(
        event: PointerEvent<HTMLElement>,
        mode: "move" | "resize",
    ) {
        if (
            !rect ||
            event.button !== 0 ||
            (mode === "move" && (event.target as HTMLElement).closest("button"))
        )
            return;
        event.preventDefault();
        // 操作浮窗后将键盘焦点移出画布，避免 Delete 仍然删除选中项。
        event.currentTarget.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture(event.pointerId);
        gesture.current = {
            mode,
            x: event.clientX,
            y: event.clientY,
            rect: currentRect(rect),
        };
    }
    // 首次拖动从实际内容高度开始，避免浮窗突然拉长。
    function currentRect(value: Rect) {
        return {
            ...value,
            height: element.current?.offsetHeight ?? value.height,
        };
    }
    function move(event: PointerEvent<HTMLElement>) {
        const start = gesture.current;
        if (!start) return;
        const dx = event.clientX - start.x,
            dy = event.clientY - start.y;
        if (start.mode === "move") {
            setRect(
                constrain({
                    ...start.rect,
                    x: start.rect.x + dx,
                    y: start.rect.y + dy,
                }),
            );
            return;
        }
        resize(
            start.rect,
            dx,
            dy,
        );
    }
    // 鼠标与键盘共用同一组尺寸限制，保持左上角不动。
    function resize(
        rect: Rect,
        dx: number,
        dy: number,
    ) {
        const b = bounds.current;
        setResized(true);
        setRect(
            constrain({
                ...rect,
                width: Math.min(
                    rect.width + dx,
                    b.right - rect.x,
                ),
                height: Math.min(
                    rect.height + dy,
                    b.bottom - rect.y,
                ),
            }),
        );
    }
    function end(event: PointerEvent<HTMLElement>) {
        gesture.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId))
            event.currentTarget.releasePointerCapture(event.pointerId);
    }
    function handleMove(event: PointerEvent<HTMLElement>) {
        begin(
            event,
            "move",
        );
    }
    function handleResize(event: PointerEvent<HTMLElement>) {
        begin(
            event,
            "resize",
        );
    }
    function handleArrow(event: KeyboardEvent<HTMLButtonElement>) {
        if (!rect) return;
        const size = currentRect(rect);
        if (event.key === "ArrowRight") resize(
            size,
            10,
            0,
        );
        else if (event.key === "ArrowLeft") resize(
            size,
            -10,
            0,
        );
        else if (event.key === "ArrowUp") resize(
            size,
            0,
            -10,
        );
        else if (event.key === "ArrowDown") resize(
            size,
            0,
            10,
        );
        else return;
        event.preventDefault();
    }
    let style: CSSProperties = { visibility: "hidden" };
    if (rect) {
        style = {
            left: rect.x,
            top: rect.y,
            width: rect.width,
            maxHeight: bounds.current.bottom - rect.y,
        };
        if (resized) style.height = rect.height;
    }
    return (
        <section
            ref={element}
            className="property-window"
            role="dialog"
            aria-label={title ?? text("properties")}
            style={style}
        >
            <div
                className="property-window-title"
                tabIndex={-1}
                onPointerDown={handleMove}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={end}
            >
                <strong>{title ?? text("properties")}</strong>
                <button
                    aria-label={text("closeProperties")}
                    onClick={close}
                >
                    ×
                </button>
            </div>
            <div className="property-window-content">{children}</div>
            <button
                className="property-window-resize"
                aria-label={text("resizeProperties")}
                title={text("dragResize")}
                onPointerDown={handleResize}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={end}
                onKeyDown={handleArrow}
            >
                ◢
            </button>
        </section>
    );
}
