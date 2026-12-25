// 类型画布的几何只从内容和包含关系推导，缩放、选中和端口引用数都不移动卡片。
import type { DataType } from "../share/document";
import type { TypeIndex } from "./hierarchy";

export interface TypeBox {
    type: DataType;
    children: TypeBox[];
    x: number;
    y: number;
    width: number;
    height: number;
    heading: number;
    horizontal: boolean;
}

export interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

// 估算标题宽度并限制超长字段，绘制时通过悬停提示查看全文。
function labelWidth(name: string) {
    let width = 0;
    for (const ch of name) {
        width += ch.charCodeAt(0) > 255 ? 19 : 11;
        if (width > 480) break;
    }
    return width;
}

function arrange(type: DataType, children: TypeBox[], root: boolean, focused: boolean) {
    const alias = type.extensions.alias;
    const text = labelWidth(type.name) + (typeof alias === "string" ? labelWidth(alias) : 0);
    const width = Math.max(focused ? 414 : 298, Math.min(560, 84 + text));
    const box: TypeBox = {
        type, children, x: 0, y: 0, width, height: focused ? 86 : 71,
        heading: focused ? 58 : 54, horizontal: root && children.length === 2,
    };
    if (!children.length) return box;

    // 顶层两支并列，其余层级纵排。父框为分支线和标题预留独立空间。
    if (box.horizontal) {
        const [left, right] = children;
        box.heading = 60;
        left.x = 24;
        right.x = left.x + left.width + 26;
        left.y = right.y = box.heading + 32;
        box.width = right.x + right.width + 24;
        box.height = left.y + Math.max(left.height, right.height) + 24;
    } else {
        const pad = focused ? 24 : 18;
        const lane = focused ? 50 : 42;
        const gap = focused ? 18 : 13;
        let widest = 0;
        for (const child of children) widest = Math.max(widest, child.width);
        let y = box.heading + pad;
        for (const child of children) {
            child.x = lane;
            child.y = y;
            child.width = widest;
            y += child.height + gap;
        }
        box.width = Math.max(width, lane + widest + pad);
        box.height = y - gap + pad;
    }
    return box;
}

// 按文档顺序分列，利用最高类型旁的空间排放较小类型。
function columns(roots: TypeBox[]) {
    let area = 0;
    let tallest = 0;
    for (const root of roots) {
        area += (root.width + 46) * (root.height + 40);
        tallest = Math.max(tallest, root.height);
    }
    const limit = Math.max(tallest, Math.sqrt(area / 1.6));
    let x = 0, y = 0, width = 0, height = 0;
    for (const root of roots) {
        if (y && y + root.height > limit) {
            x = width + 46;
            y = 0;
        }
        root.x = x;
        root.y = y;
        width = Math.max(width, x + root.width);
        height = Math.max(height, y + root.height);
        y += root.height + 40;
    }
    return { x: 0, y: 0, width, height };
}

// 从内向外计算尺寸，再按 React Flow 要求从父到子生成节点。无需递归或逐一测量 DOM。
export function layoutTypes(index: TypeIndex, scope: string) {
    const current = index.byId.get(scope);
    const roots = current ? [current] : index.children.get("") ?? [];
    const order = roots.slice();
    for (const item of order) {
        for (const child of index.children.get(item.id) ?? []) order.push(child);
    }
    const boxes = new Map<string, TypeBox>();
    for (let i = order.length - 1; i >= 0; i--) {
        const type = order[i];
        const children = (index.children.get(type.id) ?? []).map((item) => boxes.get(item.id)!);
        boxes.set(type.id, arrange(type, children, i < roots.length, !!current));
    }
    const bounds = columns(roots.map((item) => boxes.get(item.id)!));
    const absolute = new Map<string, Rect>();
    const nodes = order.map((type) => {
        const box = boxes.get(type.id)!;
        const { x, y, width, height } = box;
        const parent = absolute.get(type.parentId);
        absolute.set(type.id, {
            x: (parent?.x ?? 0) + x,
            y: (parent?.y ?? 0) + y,
            width, height,
        });
        return {
            id: type.id,
            parentId: parent ? type.parentId : undefined,
            position: { x, y },
            width, height,
            type: "typeCard" as const,
            data: { box, root: !parent },
        };
    });
    return { nodes, bounds, absolute };
}
