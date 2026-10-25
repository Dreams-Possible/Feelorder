// 节点初始尺寸由左右端口行数与文字长度估算，手动调整以此作为内容下限。
import type { Module } from './model';
export function nodeGeometry(module: Module) {
  const textWidth = (text: string) => [...text].reduce((width, char) => width + (char.charCodeAt(0) > 255 ? 14 : 8), 0);
  const sideWidth = (ports: Module['inputs']) => Math.max(0, ...ports.map(port => textWidth(port.name)));
  return {
    width: Math.max(220, textWidth(module.name) + 48, sideWidth(module.inputs) + sideWidth(module.outputs) + 80),
    height: 76 + Math.max(1, module.inputs.length, module.outputs.length) * 40,
  };
}
