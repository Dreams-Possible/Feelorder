import ui from '../resources/editor-ui.json';
import { text } from '../resources/messages';
// 自定义模块节点：展示声明、左右端口和选择状态。
import { memo, useCallback, type CSSProperties } from 'react';
import { Handle, Position, NodeResizer, useStore, type Node, type NodeProps, type ReactFlowState } from '@xyflow/react';
import type { Module, DataType } from './model';
import { portColor } from './colors';
import { nodeGeometry } from './nodeGeometry';
import { needsCompactNode, type PortPlacement } from './graphGeometry';

// 画布节点携带模块声明及类型目录，用于显示端口类型名称。
export type ContractNodeType = Node<{ module: Module; types: DataType[]; ports: PortPlacement[]; boundary?: 'input'|'output'; enter?: () => void }, 'contract'>;
// 使用 memo 避免位置变化时重复渲染不变的节点内容。
export const ContractNode = memo(function ContractNode({ data, selected, width, height }: NodeProps<ContractNodeType>) {
  const { module, types } = data;
  const minimum = nodeGeometry(module);
  const actualWidth = width ?? minimum.width, actualHeight = height ?? minimum.height;
  const compact = useStore(useCallback((state: ReactFlowState) => needsCompactNode(actualWidth, actualHeight, state.transform[2]), [actualWidth, actualHeight]));
  // React Flow 的 ResizeObserver 会读取 DOM 锚点；远景只保留不绘制、无订阅的定位标记。
  // 它们与 Node.handles 共用坐标，不创建 Handle 组件、文字、命中区或缩放控制。
  if (compact) return <div className={`contract-node is-compact ${selected ? 'is-selected' : ''}`} data-detail="compact">
    {data.ports.map(port => <span key={port.id} className={`compact-anchor ${port.direction === 'inputs' ? 'target' : 'source'}`}
      data-handleid={port.id} data-handlepos={port.direction === 'inputs' ? Position.Left : Position.Right}
      style={{left: (port.direction === 'inputs' ? 0 : actualWidth) - ui.node.borderWidth, top: port.y, width: ui.port.size, height: ui.port.size}} />)}
  </div>;
  return <div className={`contract-node ${selected ? 'is-selected' : ''} ${data.boundary ? 'interface-node interface-'+data.boundary : ''}`} data-detail="full"
    style={{ '--node-title-height': `${ui.node.titleHeight}px`, '--node-border-width': `${ui.node.borderWidth}px` } as CSSProperties}>
    {selected && <NodeResizer minWidth={minimum.width} minHeight={minimum.height} color="var(--accent)" />}
    <header title={module.comment}><strong>{module.name || text('message040')}</strong>
      {module.subgraph && <button className="subgraph-enter nodrag nopan" title={text('enterSubgraph')} aria-label={text('enterSubgraph')} onClick={event=>{event.stopPropagation();data.enter?.();}}>{text('subgraphBadge')}</button>}
    </header>
    {/* 数值几何和 DOM 共用定位；不用每个节点再发起强制测量。 */}
    {data.ports.map(placement => {
      const port = module[placement.direction].find(port => port.id === placement.id)!;
      const input = placement.direction === 'inputs';
      return <div className="positioned-port" key={port.id}>
        <div className={`port-row ${input ? 'inputs' : 'outputs'}`} style={{ top: placement.y }}>
          <span title={`${port.comment}\n${types.find(type => type.id === port.typeId)?.name ?? text('message069')}`}>{port.name || text('message070')}</span>
        </div>
        <div onClick={event => event.stopPropagation()}>
          <Handle id={port.id} type={input ? 'target' : 'source'} position={input ? Position.Left : Position.Right}
            style={{ background: portColor(port, types), left: (input ? 0 : actualWidth) - ui.node.borderWidth, right: 'auto', top: placement.y,
              width: ui.port.size, height: ui.port.size, transform: 'translate(-50%, -50%)', '--port-hit-padding': `${ui.port.hitPadding}px` } as CSSProperties} />
        </div>
      </div>;
    })}
  </div>;
});
