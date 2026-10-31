import ui from '../resources/editor-ui.json';
// 节点初始尺寸由左右端口行数与文字长度估算，手动调整以此作为内容下限。
import type { Module } from './model';
export function nodeGeometry(module: Module) {
  const textWidth = (text: string) => [...text].reduce((width, char) => width + (char.charCodeAt(0) > 255 ? ui.node.wideChar : ui.node.narrowChar), 0);
  const sideWidth = (ports: Module['inputs']) => Math.max(0, ...ports.map(port => textWidth(port.name)));
  return {
    width: Math.max(ui.node.minWidth, textWidth(module.name) + ui.node.titlePadding, sideWidth(module.inputs) + sideWidth(module.outputs) + ui.node.portsPadding),
    height: ui.node.headerHeight + Math.max(1, module.inputs.length, module.outputs.length) * ui.node.rowHeight,
  };
}
