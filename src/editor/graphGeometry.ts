// 节点、端口与视口共用几何计算，简框和详细视图使用完全相同的连线锚点。
import { Position, getNodesBounds, getViewportForBounds, type Node, type NodeHandle, type Viewport } from '@xyflow/react';
import type { Module } from './model';
import ui from '../resources/editor-ui.json';

export interface PortPlacement { id: string; direction: 'inputs' | 'outputs'; y: number }
// y 相对于节点边框内侧；预计算的 Handle 坐标使用节点外框为原点。
export function portPlacements(module: Module, height: number): PortPlacement[] {
  const available = Math.max(0, height - ui.node.borderWidth * 2 - ui.node.titleHeight - ui.node.portPadding * 2);
  return (['inputs', 'outputs'] as const).flatMap(direction => module[direction].map((port, index, ports) => ({
    id: port.id, direction,
    y: ui.node.titleHeight + ui.node.portPadding + available * (index + 0.5) / ports.length,
  })));
}
// 显式 handles 和 measured 让视口外节点无需 DOM 测量就能参与连线及全貌计算。
export function portHandles(placements: PortPlacement[], width: number): NodeHandle[] {
  const half = ui.port.size / 2;
  return placements.map(port => ({
    id: port.id, type: port.direction === 'inputs' ? 'target' : 'source',
    position: port.direction === 'inputs' ? Position.Left : Position.Right,
    x: (port.direction === 'inputs' ? 0 : width) - half,
    y: port.y + ui.node.borderWidth - half, width: ui.port.size, height: ui.port.size,
  }));
}
// 按屏幕中的实际尺寸降级，仅在跨越阈值时切换显示，不随每个缩放刻度重建内容。
export function detailZoom(width: number, height: number): number {
  return Math.max(ui.node.detailMinScreenWidth / width, ui.node.detailMinScreenHeight / height);
}
export function needsCompactNode(width: number, height: number, zoom: number): boolean {
  return zoom < detailZoom(width, height);
}
// 边界始终取完整图，不能使用经过可见区域裁剪的节点集合。
export function overviewViewport(nodes: Node[], width: number, height: number): Viewport {
  if (!nodes.length || width <= 0 || height <= 0) return { x: 0, y: 0, zoom: ui.canvas.overviewMaxZoom };
  return getViewportForBounds(getNodesBounds(nodes), width, height, 0, ui.canvas.overviewMaxZoom, ui.canvas.fitPadding);
}
