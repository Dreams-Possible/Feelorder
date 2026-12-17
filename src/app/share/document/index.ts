// 工作区打开和保存文件时按 Feelorder 格式转换，应用共享同一份图数据。
import { SpaceFile } from "../../../workspace";
import {
    decode,
    encode,
} from "./codec";

export type * from "./model";

// 提供当前图的读取、订阅和修改入口。
export const DiagramData = SpaceFile.registerCodec({
    decode,
    encode,
});
