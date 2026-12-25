import {
    useState,
    useEffect,
    useRef,
    type KeyboardEvent,
    type ReactNode,
} from "react";
import { Ellipsis } from "lucide-react";

// 菜单打开期间才监听外部点击，关闭后释放监听。
export function Dropdown(props: {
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
