// 每个定义的内部结构只排版一次，成员引用复用其子树。只为视口附近的实际出现位置创建节点。
import type { DataType } from "../share/document";
import type { TypeIndex } from "./hierarchy";

export interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface TypeBox extends Rect {
    type: DataType;
    // 指向声明所在的数组，不把显示路径或临时编号写回文档。
    reference?: { owner: DataType; index: number };
    children: TypeBox[];
    heading: number;
    horizontal: boolean;
}

function labelWidth(name: string) {
    let width = 0;
    for (const ch of name) {
        width += ch.charCodeAt(0) > 255 ? 19 : 11;
        if (width > 480) break;
    }
    return width;
}

function arrange(type: DataType, children: TypeBox[], root: boolean, focused: boolean) {
    const width = Math.max(focused ? 414 : 298, 84 + labelWidth(type.name));
    const box: TypeBox = {
        type, children, x: 0, y: 0, width, height: focused ? 86 : 71,
        heading: focused ? 58 : 54, horizontal: root && children.length === 2,
    };
    if (!children.length) return box;

    // 顶层两支并列，其余层级按声明顺序纵排。分支线不改变成员的连接语义。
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

function columns(roots: TypeBox[]): Rect {
    let area = 0;
    let tallest = 0;
    for (const root of roots) {
        area += (root.width + 46) * (root.height + 40);
        tallest = Math.max(tallest, root.height);
    }
    // 少量宽卡片并排时会浪费纵向空间，比较单列与分列的适配倍率。
    const target = Math.max(tallest, Math.sqrt(area / 1.6));
    const singleHeight = roots.reduce((sum, r) => sum + r.height + 40, -40);
    const limit = singleHeight <= target * 2 ? singleHeight : target;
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

export function layoutTypes(index: TypeIndex, scope: string) {
    const current = index.byId.get(scope);
    const shapes = new Map<string, TypeBox>();

    // 每次引用都有自己的位置和别名。只复制直接成员，后代的相对坐标可以共享。
    function childrenOf(owner: DataType) {
        return owner.members.map((member, index) => {
            const shape = shapes.get(member.id)!;
            const label = labelWidth(member.name) + labelWidth(shape.type.name);
            return {
                ...shape,
                width: Math.max(shape.width, Math.min(560, 84 + label)),
                reference: { owner, index },
            };
        });
    }
    for (const type of index.bottomUp) {
        const shape = arrange(type, childrenOf(type), false, !!current);
        // 极端重复引用会让单个框超过浏览器的布局坐标范围。此时只收起作为成员的副本，
        // 顶层定义仍按完整成员列表排版，可以双击继续进入，不截断文档或限制引用深度。
        const oversized = shape.width > 1_000_000 || shape.height > 1_000_000;
        shapes.set(type.id, oversized ? arrange(type, [], false, !!current) : shape);
    }

    const definitions = current ? [current] : Array.from(index.byId.values());
    const roots = definitions.map((type) => arrange(type, childrenOf(type), true, !!current));
    const bounds = columns(roots);
    const byId = new Map(roots.map((box) => [box.type.id, box]));

    // 即使目标暂未挂载，也可以沿显示路径直接计算定位所需的绝对范围。
    function find(key: string) {
        const [id, ...path] = key.split("/");
        let box = byId.get(id);
        if (!box) return;
        let { x, y } = box;
        for (const step of path) {
            box = box.children[Number(step)];
            if (!box) return;
            x += box.x;
            y += box.y;
        }
        return { box, rect: { x, y, width: box.width, height: box.height } };
    }

    return { roots, bounds, find };
}

// 父级先于子级送入 React Flow。剪掉屏幕外的整个分支，不遍历其中的重复引用。
export function visibleTypes(roots: TypeBox[], view: Rect, threshold = 0, selected = "") {
    const pending: { id: string; box: TypeBox; parentId?: string; x: number; y: number }[] = [];
    function visit(box: TypeBox, id: string, x: number, y: number, parentId?: string) {
        if (x > view.x + view.width || y > view.y + view.height ||
            x + box.width < view.x || y + box.height < view.y) return;
        if (threshold && box.children.length && !selected.startsWith(id + "/") &&
            box.children.every((child) => child.height < threshold || child.width < 3 * threshold)) {
            box = { ...box, children: [] };
        }
        pending.push({ id, box, x, y, parentId });
    }
    for (const box of roots) visit(box, box.type.id, box.x, box.y);
    for (const { id, box, x, y } of pending) {
        box.children.forEach((child, slot) => {
            visit(child, id + "/" + slot, x + child.x, y + child.y, id);
        });
    }
    return pending.map(({ id, box, parentId }) => ({
        id, parentId,
        type: "typeCard" as const,
        position: { x: box.x, y: box.y },
        width: box.width,
        height: box.height,
        data: { box, root: !parentId },
    }));
}
