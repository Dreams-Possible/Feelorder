// 在模块名称下显示用途，端口旁显示各自的注释，底部直接编辑完整正文。
import {
    useLayoutEffect,
    useMemo,
    useRef,
    type MouseEvent,
    type CSSProperties,
} from "react";
import {
    Handle,
    Position,
    NodeResizer,
    useStore,
    useUpdateNodeInternals,
    type Node,
    type NodeProps,
    type ResizeParams,
} from "@xyflow/react";

import type {
    Module,
    Port,
    DataType,
} from "../../share/document";
import { geometry } from "../geometry";
import { useDesignText } from "../messages";
import { portColor } from "../colors";

import { ModuleContent } from "./ModuleContent";
import { useCompactLayout } from "./useCompactLayout";
import type {
    ContentArea,
    nodeGeometry,
} from "./nodeGeometry";
import {
    handleId,
    type Position as Point,
} from "./subgraphView";

// 画布节点携带模块声明及类型目录，用于显示端口类型名称。
export type ContractNodeType = Node<
    {
        module: Module;
        minimum: ReturnType<typeof nodeGeometry>;
        types: Map<
            string,
            DataType
        >;
        childArea?: ContentArea;
        origin?: Point;
        resizable?: boolean;
        boundary?: "input" | "output";
        onEnter: (id: string) => void;
        onResizeEnd: (
            id: string,
            size: ResizeParams,
        ) => void;
    },
    "contract"
>;

// 注释换行会改变各个端口的位置，即使整个模块的高度没有变化。
function portRow(port: Port) {
    return [
        port.id,
        port.comment,
    ];
}

// 用真实端口接收拖线，由 React Flow 测量端点并随模块一起移动。
export function ContractNode({
    id,
    data,
    selected,
    width,
    height,
}: NodeProps<ContractNodeType>) {
    const text = useDesignText();
    const {
        module,
        types,
        minimum,
    } = data;
    const { root, layout } = useCompactLayout(id, module);

    // 复用 React Flow 测得的尺寸。只订阅空间等级，跨过阈值时才更新名称显隐。
    const titleSpace = useStore(function checkTitleSpace(state) {
        const zoom = state.transform[2];
        if (zoom >= geometry.canvas.fullZoom) return;
        if ((width ?? minimum.width) * zoom < geometry.node.minTitleWidth) return "narrow";
        if ((height ?? minimum.height) * zoom < geometry.node.minTitleHeight) return "short";
    });

    // 即使外框大小不变，端口增删和封装接口列宽变化也需要重新定位接线。
    const updateNodeInternals = useUpdateNodeInternals();
    const portLayout = useMemo(() => JSON.stringify([
        minimum.inputWidth,
        minimum.outputWidth,
        minimum.headingHeight,
        minimum.contentHeight,
        module.inputs.map(portRow),
        module.outputs.map(portRow),
    ]), [minimum, module.inputs, module.outputs]);
    const previous = useRef(portLayout);
    useLayoutEffect(
        () => {
            if (previous.current === portLayout) return;
            previous.current = portLayout;
            updateNodeInternals(id);
        },
        [
            id,
            portLayout,
            updateNodeInternals,
        ],
    );

    let className = "contract-node";
    if (module.subgraph) className += " subgraph-node";
    else if (!module.inputs.length && !module.outputs.length) className += " no-ports";
    if (selected) className += " is-selected";
    if (data.boundary) className += " interface-node interface-" + data.boundary;
    // 同一侧的端口均分可用高度，圆点跟随所在行移动。
    function renderColumn(direction: "inputs" | "outputs") {
        const ports = module[direction];
        if (!ports.length) return null;
        let side = Position.Right;
        let kind: "source" | "target" = "source";
        let innerSide = Position.Left;
        let innerKind: "source" | "target" = "target";
        if (direction === "inputs") {
            innerSide = Position.Right;
            innerKind = "source";
            side = Position.Left;
            kind = "target";
        }

        // 名称和类型可在悬停时查看，颜色优先采用端口自己的设置。
        function renderPort(port: Port, index: number) {
            const type = types.get(port.typeId);
            const labelHeight = layout?.[direction][index];
            let label;
            if (labelHeight === undefined) {
                const title = [
                    port.name,
                    port.comment,
                    type?.name ?? text("unknownType"),
                ].filter(Boolean).join("\n");
                const note = port.comment.trim();
                label = (
                    <div className="port-label" title={title}>
                        <span>{port.name || text("unnamedPort")}</span>
                        {note && <small>{note}</small>}
                    </div>
                );
            }
            const style = {
                width: geometry.port.size,
                height: geometry.port.size,
                "--xy-handle-background-color": portColor(
                    port,
                    type,
                ),
            };
            // 父图接外侧，子图接内侧。两段线可以独立选择和删除。
            let inner;
            if (module.subgraph) {
                inner = (
                    <Handle
                        id={handleId(
                            port.id,
                            true,
                        )}
                        className="inner-port"
                        type={innerKind}
                        position={innerSide}
                        onClick={stopClick}
                        style={style}
                    />
                );
            }
            return (
                <div
                    className="port-row"
                    key={port.id}
                    style={{ flexBasis: labelHeight }}
                >
                    {label}
                    <Handle
                        id={handleId(
                            port.id,
                            false,
                        )}
                        type={kind}
                        position={side}
                        onClick={stopClick}
                        style={style}
                    />
                    {inner}
                </div>
            );
        }

        return <div className={direction}>{ports.map(renderPort)}</div>;
    }
    // 操作端口或进入子图时不弹出模块属性。
    function stopClick(event: MouseEvent) {
        event.stopPropagation();
    }
    // 进入当前模块封装的内部图。
    function handleEnter(event: MouseEvent) {
        stopClick(event);
        data.onEnter(module.id);
    }
    // 拉伸左边或上边时，一并交出左上角的新位置。
    function handleResizeEnd(
        _: unknown,
        size: ResizeParams,
    ) {
        data.onResizeEnd(
            module.id,
            size,
        );
    }
    let resizer, enter;
    if (data.resizable)
        resizer = (
            <NodeResizer
                onResizeEnd={handleResizeEnd}
                minWidth={minimum.width}
                minHeight={minimum.height}
                handleClassName="design-resize-zone"
                lineClassName="design-resize-zone"
            />
        );
    if (module.subgraph)
        enter = (
            <button
                className="subgraph-enter nodrag nopan"
                title={text("enterSubgraph")}
                aria-label={text("enterSubgraph")}
                onClick={handleEnter}
            >
                ↗
            </button>
        );
    // 子图的临时接口不对应真实模块，不能写入正文。
    let comment, content;
    if (!layout && module.comment.trim()) comment = <p>{module.comment.trim()}</p>;
    if (layout?.content) {
        // 只保留等高空壳，父模块继续使用它绘制正文色块。
        content = <pre className="module-content" style={{ height: layout.content }} />;
    } else if (!layout && !data.boundary) {
        content = (
            <ModuleContent
                module={module}
                selected={selected}
            />
        );
    }
    let title = module.name;
    if (!title) title = text("unnamedNode");
    return (
        <div
            ref={root}
            className={className}
            style={
                {
                    "--node-font-size": geometry.node.fontSize + "px",
                    "--node-detail-size": geometry.node.detailFontSize + "px",
                    "--child-height": (data.childArea?.height ?? 0) + "px",
                    "--node-heading-height": (layout?.heading ?? minimum.headingHeight) + "px",
                    "--node-text-padding": geometry.node.textPadding + "px",
                    "--comment-line-height": geometry.node.commentLineHeight + "px",
                    "--content-line-height": geometry.node.contentLineHeight + "px",
                    "--port-row-height": geometry.node.rowHeight + "px",
                    "--input-width": minimum.inputWidth + "px",
                    "--output-width": minimum.outputWidth + "px",
                    "--node-column-offset": minimum.columnOffset + "px",
                    "--node-inset": geometry.node.inset + "px",
                    "--node-column-gap": geometry.node.columnGap + "px",
                    "--port-padding": geometry.node.portPadding + "px",
                    "--node-title-height": geometry.node.titleHeight + "px",
                    "--node-border-width": geometry.node.borderWidth + "px",
                } as CSSProperties
            }
        >
            {resizer}
            <div
                className="module-heading"
                title={module.comment}
            >
                <header>
                    <strong
                        title={title}
                        data-title-space={titleSpace}
                    >
                        {title}
                    </strong>
                    {enter}
                </header>
                {comment}
            </div>
            <div className="port-columns">
                {renderColumn("inputs")}
                {renderColumn("outputs")}
            </div>
            {content}
        </div>
    );
}
