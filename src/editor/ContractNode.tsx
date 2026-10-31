import ui from '../resources/editor-ui.json';
import { text } from '../resources/messages';
// 自定义模块节点：展示声明、左右端口和选择状态。
import { memo, useLayoutEffect, type CSSProperties } from 'react';
import { Handle, Position, NodeResizer, useUpdateNodeInternals, type Node, type NodeProps } from '@xyflow/react';
import type { Module, DataType } from './model';
import { portColor } from './colors';
import { nodeGeometry } from './nodeGeometry';

// 画布节点携带模块声明及类型目录，用于显示端口类型名称。
export type ContractNodeType = Node<{ module: Module; types: DataType[] }, 'contract'>;
// 使用 memo 避免位置变化时重复渲染不变的节点内容。
export const ContractNode = memo(function ContractNode({ id, data, selected, width, height }: NodeProps<ContractNodeType>) {
  const { module, types } = data;
  const minimum = nodeGeometry(module);
  const updateNodeInternals = useUpdateNodeInternals();
  // 展开、缩放或端口变动后，重新定位连接点；始终保留原端口身份。
  useLayoutEffect(() => { updateNodeInternals(id); }, [id, selected, width, height, module.inputs.length, module.outputs.length, updateNodeInternals]);
  return <div className={`contract-node ${selected ? 'is-selected' : ''}`}>
    <NodeResizer isVisible={selected} minWidth={minimum.width} minHeight={minimum.height} color="var(--accent)" />
    <header title={module.comment}><strong>{module.name || text('message040')}</strong></header>
    {/* 每个端口使用自身 ID 作为 Handle ID，使连线独立于排列顺序。 */}
    <div className="port-columns">
      {(['inputs', 'outputs'] as const).map(direction => <div key={direction} className={`port-column ${direction}`}>
        {module[direction].map(port => <div className="port-row" key={port.id} title={port.comment} onClick={event => { if ((event.target as HTMLElement).closest('.react-flow__handle')) event.stopPropagation(); }}>
          {/* 透明热区属于 Handle，保持圆点和连线锚点尺寸；端口点击不冒泡为模块点击。 */}
          <Handle style={{ background: portColor(port, types), '--port-hit-padding': `${ui.port.hitPadding}px` } as CSSProperties} id={port.id} type={direction === 'inputs' ? 'target' : 'source'} position={direction === 'inputs' ? Position.Left : Position.Right} />
          <span title={`${port.comment}\n${types.find(t => t.id === port.typeId)?.name ?? text('message069')}`}>{port.name || text('message070')}</span>
        </div>)}
      </div>)}
    </div>
  </div>;
});
