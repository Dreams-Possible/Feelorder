// 颜色只影响显示；空端口颜色继承类型颜色，最终回退到灰色。
import type { DataType, Port } from './model';
export const DEFAULT_PORT_COLOR = '#9ca3af';
export function portColor(port: Port, types: DataType[]): string {
  return port.color.trim() || types.find(type => type.id === port.typeId)?.color.trim() || DEFAULT_PORT_COLOR;
}
