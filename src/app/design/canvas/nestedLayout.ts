// 计算展开后的容器尺寸与内容原点。文件中每个模块仍只有一份所属图内的坐标。
import type { Dimensions } from "@xyflow/react";

import type {
    Layout,
    Module,
} from "../../share/document";
import type { indexModules } from "../hierarchy";
import { geometry } from "../geometry";

import type { ContractNodeType } from "./ContractNode";
import {
    nodeGeometry,
    type ContentArea,
} from "./nodeGeometry";
import {
    indexLayout,
    type Position,
    type projectModules,
} from "./subgraphView";

// 一个模块占用的空间包含它内部所有已展开的图。
interface Box extends Dimensions {
    minimum: ReturnType<typeof nodeGeometry>;
    childArea?: ContentArea;
}

// 端口换行可能撑高模块。只用实测高度为外层预留空间，不固定模块自身的高度。
function occupiedHeight(
    box: Box,
    node?: ContractNodeType,
) {
    return Math.max(
        box.height,
        node?.measured?.height ?? 0,
    );
}

// 返回直属子模块在所属图中的范围。更深一层的大小已包含在各自的外框中。
function boundsOf(
    children: Module[],
    positions: ReadonlyMap<
        string,
        Position
    >,
    boxes: ReadonlyMap<
        string,
        Box
    >,
    previous: ReadonlyMap<
        string,
        ContractNodeType
    >,
) {
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const child of children) {
        const point = positions.get(child.id)!;
        const size = boxes.get(child.id)!;
        left = Math.min(
            left,
            point.x,
        );
        top = Math.min(
            top,
            point.y,
        );
        right = Math.max(
            right,
            point.x + size.width,
        );
        bottom = Math.max(
            bottom,
            point.y + occupiedHeight(
                size,
                previous.get(child.id),
            ),
        );
    }
    return {
        left,
        top,
        right,
        bottom,
    };
}

// 独立编辑时可以把模块放到负坐标。嵌入父框时为这部分内容留出空间，
// 同一视图内不因最左或最上的子模块向内移动而改变其他模块的位置。
function expand(
    module: Module,
    minimum: Box["minimum"],
    bounds: ReturnType<typeof boundsOf>,
    previous: ContentArea | undefined,
): Box {
    const pad = geometry.subgraph.padding + geometry.node.borderWidth;
    const inset = {
        x: pad,
        y: pad + minimum.headingHeight,
    };
    let right = pad;
    if (module.inputs.length) inset.x += minimum.inputWidth;
    if (module.outputs.length) right += minimum.outputWidth;

    const origin = {
        x: inset.x - Math.min(
            0,
            bounds.left,
        ),
        y: inset.y - Math.min(
            0,
            bounds.top,
        ),
    };
    if (previous) {
        origin.x = Math.max(
            origin.x,
            inset.x + previous.origin.x - previous.inset.x,
        );
        origin.y = Math.max(
            origin.y,
            inset.y + previous.origin.y - previous.inset.y,
        );
    }
    // 正文从子模块区域下方开始，换行时只向下撑开外框。
    const childHeight = origin.y - inset.y + bounds.bottom + 2 * geometry.subgraph.padding;
    return {
        minimum,
        childArea: {
            height: childHeight,
            origin,
            inset,
        },
        width: Math.max(
            minimum.width,
            origin.x + bounds.right + right,
        ),
        height: Math.max(
            minimum.height,
            minimum.headingHeight + childHeight + minimum.contentHeight + 2 * geometry.node.borderWidth,
        ),
    };
}

// 先确定最内层的尺寸，再向外逐级撑开父框。其他同级模块保留文件中的位置。
export function nestedLayout(
    view: ReturnType<typeof projectModules>,
    index: ReturnType<typeof indexModules>,
    layout: Layout[],
    sizes: ReadonlyMap<
        string,
        Dimensions
    >,
    previous: ReadonlyMap<
        string,
        ContractNodeType
    >,
) {
    const positions = indexLayout(layout);
    const boxes = new Map<
        string,
        Box
    >();
    for (let i = view.modules.length - 1; i >= 0; i--) {
        const module = view.modules[i];
        // 移动和测量不改变模块声明，沿用上次的文字和端口尺寸。实际占用高度仍按最新测量计算。
        const prior = previous.get(module.id)?.data;
        const minimum = prior?.module === module ? prior.minimum : nodeGeometry(module);
        const children = index.children.get(module.id);
        if (module.subgraph) {
            let bounds = {
                left: 0,
                top: 0,
                right: geometry.node.minWidth,
                bottom: geometry.node.rowHeight,
            };
            if (children?.length) {
                bounds = boundsOf(
                    children,
                    positions,
                    boxes,
                    previous,
                );
            }
            boxes.set(
                module.id,
                expand(
                    module,
                    minimum,
                    bounds,
                    prior?.childArea,
                ),
            );
        } else {
            const size = sizes.get(module.id);
            boxes.set(
                module.id,
                {
                    minimum,
                    width: Math.max(
                        minimum.width,
                        size?.width ?? 0,
                    ),
                    height: Math.max(
                        minimum.height,
                        size?.height ?? 0,
                    ),
                },
            );
        }
    }

    // 单独进入子图后，左右端子放在本层全部内容的外侧。
    if (view.boundaries.size) {
        let bounds = {
            left: 0,
            top: 0,
            right: geometry.subgraph.emptyWidth,
            bottom: geometry.subgraph.emptyHeight,
        };
        if (view.children.length) {
            bounds = boundsOf(
                view.children,
                positions,
                boxes,
                previous,
            );
        }
        for (const [
            id,
            direction,
        ] of view.boundaries) {
            const box = boxes.get(id)!;
            const height = occupiedHeight(
                box,
                previous.get(id),
            );
            let x = bounds.right + geometry.subgraph.interfaceGap;
            if (direction === "input") x = bounds.left - geometry.subgraph.interfaceGap - box.width;
            positions.set(
                id,
                {
                    x,
                    y: (bounds.top + bounds.bottom - height) / 2,
                },
            );
        }
    }
    return {
        positions,
        boxes,
    };
}
