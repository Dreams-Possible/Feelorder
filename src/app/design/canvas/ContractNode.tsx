// 模块显示名称、用途和端口，可直接编辑端口名称、类型与正文。
import {
    useContext,
    useLayoutEffect,
    useMemo,
    useRef,
    type MouseEvent,
    type CSSProperties,
} from "react";
import {
    Handle,
    Position,
    useStore,
    useUpdateNodeInternals,
    type Node,
    type NodeProps,
} from "@xyflow/react";

import type {
    Module,
    Port,
    DataType,
} from "../../share/document";
import { geometry } from "../geometry";
import { useDesignText } from "../messages";
import { portColor } from "../colors";

import { ModuleText, ShowContent } from "./ModuleContent";
import { PortFields } from "./PortFields";
import { useCompactLayout } from "./useCompactLayout";
import type {
    ContentArea,
    nodeGeometry,
} from "./nodeGeometry";
import {
    handleId,
    type Position as Point,
} from "./moduleView";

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
        boundary?: "input" | "output";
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
    const expanded = Boolean(data.childArea);
    const full = useContext(ShowContent);
    const { root, layout } = useCompactLayout(id, module, expanded ? minimum.headingHeight : undefined);

    // 复用 React Flow 测得的尺寸。只订阅空间等级，跨过阈值时才更新名称显隐。
    const titleSpace = useStore(function checkTitleSpace(state) {
        const zoom = state.transform[2];
        if (zoom >= geometry.canvas.fullZoom) return;
        if ((width ?? minimum.width) * zoom < geometry.node.minTitleWidth) return "narrow";
        if ((height ?? minimum.height) * zoom < geometry.node.minTitleHeight) return "short";
    });

    // 即使外框大小不变，端口增删和内侧手柄显隐也需要重新定位接线。
    const updateNodeInternals = useUpdateNodeInternals();
    const portLayout = useMemo(() => JSON.stringify([
        expanded,
        minimum.inputWidth,
        minimum.outputWidth,
        minimum.headingHeight,
        minimum.contentHeight,
        module.inputs.map(portRow),
        module.outputs.map(portRow),
    ]), [expanded, minimum, module.inputs, module.outputs]);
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
    if (expanded) className += " has-interior";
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

        // 进入模块后两侧的临时接口方向相反，编辑应写回所属模块的真实端口。
        const owner = data.boundary ? module.parentId : module.id;
        const portSide = data.boundary ? (data.boundary === "input" ? "inputs" : "outputs") : direction;
        function renderPort(port: Port, index: number) {
            const type = types.get(port.typeId);
            const labelHeight = layout?.[direction][index];
            const note = port.comment.trim();
            let label;
            if (labelHeight === undefined) {
                label = (
                    <div className="port-label">
                        {full ? (
                            <PortFields
                                moduleId={owner}
                                direction={portSide}
                                port={port}
                                types={types}
                            />
                        ) : (
                            // 紧凑模式仅测量注释的折行，保留名称与类型两行的高度。
                            <div className="port-fields" />
                        )}
                        {note && <small title={note}>{note}</small>}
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
            // 父层接外侧，模块内部接内侧。两段线可以独立选择和删除。
            let inner;
            if (expanded) {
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
                    data-port-id={port.id}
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
    // 操作端口时保留模块选择。
    function stopClick(event: MouseEvent) {
        event.stopPropagation();
    }
    // 虚拟接口沿用固定标题。缩小后只保留名称和排版所需的文字占位。
    const editable = full && !data.boundary;
    const title = module.name || text("unnamedNode");
    let comment, content;
    if (editable) {
        comment = <ModuleText module={module} field="comment" selected={selected} />;
        content = <ModuleText module={module} field="content" selected={selected} />;
    } else if (!layout) {
        if (module.comment.trim()) comment = <p>{module.comment}</p>;
        if (module.content.trim()) content = <pre className="module-content">{module.content}</pre>;
    } else if (layout.content) {
        content = <pre className="module-content" style={{ height: layout.content }} />;
    }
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
                    "--port-field-height": geometry.node.portFieldHeight + "px",
                    "--port-line-gap": geometry.node.portLineGap + "px",
                    "--port-type-padding": geometry.node.typePadding + "px",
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
            <div
                className="module-heading"
                title={module.comment}
            >
                <header>
                    <strong
                        title={title}
                        data-title-space={titleSpace}
                    >
                        {editable ? <ModuleText module={module} field="name" selected={selected} /> : title}
                    </strong>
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
