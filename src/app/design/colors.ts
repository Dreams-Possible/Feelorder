// 未指定端口颜色时，先使用类型颜色，仍为空时显示灰色。
import type {
    DataType,
    Port,
} from "../share/document";
import { defaultTypeColor } from "../share/properties/colors";

// 按端口、类型和默认色的顺序确定端口的显示颜色。
export function portColor(
    port: Port,
    type?: DataType,
): string {
    if (port.color.trim()) return port.color.trim();
    if (type?.color.trim()) return type.color.trim();
    return defaultTypeColor;
}
