// 定义 Feelorder 文档中的契约、连接和布局，不包含画布运行时状态。

// 自定义字段可嵌套保存 JSON 对象和数组。
type JsonValue = string | number | boolean | null | JsonValue[] | Extensions;

// 保存用户自定义字段，保留未参与编辑的内容。
interface Extensions {
    [key: string]: JsonValue;
}

// 成员的 id 直接引用类型定义。多次引用同一类型时，各自保留别名和注释。
export interface TypeMember {
    id: string;
    name: string;
    comment: string;
}

// 所有类型平铺保存，按 members 的顺序组合其他类型。
export interface DataType {
    id: string;
    name: string;
    comment: string;
    color: string;
    members: TypeMember[];
    extensions: Extensions;
}

// 端口的编号在所属模块内唯一，方向由所在的输入或输出列表决定。
export interface Port {
    id: string;
    name: string;
    typeId: string;
    color: string;
    comment: string;
    extensions: Extensions;
}

// 模块平铺保存，parentId 为空表示属于根图。
export interface Module {
    id: string;
    parentId: string;
    name: string;
    comment: string;
    // 模块的纯文本正文，与用途说明分开保存。
    content: string;
    inputs: Port[];
    outputs: Port[];
    extensions: Extensions;
}

// 连接端点通过模块和端口两个编号定位。
export interface Endpoint {
    moduleId: string;
    portId: string;
}

// 连接只能在所属图内传递数据。
export interface Connection {
    id: string;
    from: Endpoint;
    to: Endpoint;
    comment: string;
    scopeId: string;
}

// 记录模块在所属图中的逻辑坐标。
export interface Layout {
    moduleId: string;
    position: {
        x: number;
        y: number;
    };
}

// 四份文件的主数组共同组成一张图，其他根字段和附加文件随文档保存。
export interface Diagram {
    modules: Module[];
    connections: Connection[];
    types: DataType[];
    layout: Layout[];
    fileRoots: Record<string, Extensions>;
    attachments: Record<string, Uint8Array>;
}
