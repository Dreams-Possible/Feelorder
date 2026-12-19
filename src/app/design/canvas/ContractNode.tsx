// 显示模块名称、左右端口和选择状态。
import {
    useLayoutEffect,
    useRef,
    type MouseEvent,
    type CSSProperties,
} from "react";
import {
    Handle,
    Position,
    NodeResizer,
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

import type { nodeGeometry } from "./nodeGeometry";

// 画布节点携带模块声明及类型目录，用于显示端口类型名称。
export type ContractNodeType = Node<
    {
        module: Module;
        minimum: ReturnType<typeof nodeGeometry>;
        types: Map<
            string,
            DataType
        >;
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

// 用端口编号区分替换和改名，改名后仍连接原端口。
function portId(port: Port) {
    return port.id;
}

// 用真实端口接收拖线，由 React Flow 测量端点并随模块一起移动。
export function ContractNode({
    id,
    data,
    selected,
}: NodeProps<ContractNodeType>) {
    const text = useDesignText();
    const {
        module,
        types,
        minimum,
    } = data;

    // 同一尺寸下也可能增删或更换端口。普通拉伸由 React Flow 自行测量。
    const updateNodeInternals = useUpdateNodeInternals();
    const portIds = JSON.stringify([
        module.inputs.map(portId),
        module.outputs.map(portId),
    ]);
    const previous = useRef(portIds);
    useLayoutEffect(
        () => {
            if (previous.current === portIds) return;
            previous.current = portIds;
            updateNodeInternals(id);
        },
        [
            id,
            portIds,
            updateNodeInternals,
        ],
    );

    let className = "contract-node";
    if (!module.inputs.length && !module.outputs.length) className += " no-ports";
    if (selected) className += " is-selected";
    if (data.boundary) className += " interface-node interface-" + data.boundary;
    // 同一侧的端口均分可用高度，圆点跟随所在行移动。
    function renderColumn(direction: "inputs" | "outputs") {
        const ports = module[direction];
        if (!ports.length) return null;
        let side = Position.Right;
        let kind: "source" | "target" = "source";
        if (direction === "inputs") {
            side = Position.Left;
            kind = "target";
        }

        // 名称和类型可在悬停时查看，颜色优先采用端口自己的设置。
        function renderPort(port: Port) {
            const type = types.get(port.typeId);
            const title = [
                port.name,
                port.comment,
                type?.name ?? text("unknownType"),
            ]
                .filter(Boolean)
                .join("\n");
            let name = port.name;
            if (!name) name = text("unnamedPort");
            return (
                <div
                    className="port-row"
                    key={port.id}
                >
                    <span title={title}>{name}</span>
                    <Handle
                        id={encodeURIComponent(port.id)}
                        type={kind}
                        position={side}
                        onClick={stopClick}
                        style={{
                            width: geometry.port.size,
                            height: geometry.port.size,
                            background: portColor(
                                port,
                                type,
                            ),
                        }}
                    />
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
    let title = module.name;
    if (!title) title = text("unnamedNode");
    return (
        <div
            className={className}
            style={
                {
                    "--node-font-size": geometry.node.fontSize + "px",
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
            <header title={module.comment}>
                <strong title={title}>{title}</strong>
                {enter}
            </header>
            <div className="port-columns">
                {renderColumn("inputs")}
                {renderColumn("outputs")}
            </div>
        </div>
    );
}
