// 契约文档的数据模型与通用对象工厂。
// 扩展字段支持标准 JSON 值，便于与文件格式直接对应。
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type Extensions = Record<string, JsonValue>;
// 端口以稳定 ID 被连接引用，类型由 typeId 指定。
export interface Port { id: string; name: string; typeId: string; color: string; comment: string; extensions: Extensions }
// 模块保存接口声明和说明，输入输出分别排列。
export interface Module { id: string; name: string; comment: string; inputs: Port[]; outputs: Port[]; extensions: Extensions; parentId: string; subgraph: boolean }
// 类型是用户命名的身份，扩展信息不参与匹配。
export interface DataType { id: string; name: string; color: string; extensions: Extensions }
// 连接通过模块 ID 与端口 ID 指定两端。
export interface Connection { id: string; from: { moduleId: string; portId: string }; to: { moduleId: string; portId: string }; comment: string; scopeId: string }
// 持久化布局仅记录模块的二维坐标。
export interface Layout { moduleId: string; position: { x: number; y: number } }
// 内存文档聚合四类文件内容。
export interface ContractDocument { modules: Module[]; connections: Connection[]; layout: Layout[]; types: DataType[] }

// 所有新对象统一分配身份；显示名称与对象身份独立。
const assigned = new Set<string>();
// 文件载入时登记已有身份，后续随机分配也检查文档中的标识。
export function registerIdentities(document: ContractDocument): ContractDocument {
  for (const item of [...document.modules, ...document.connections, ...document.types]) assigned.add(item.id);
  for (const module of document.modules) for (const port of [...module.inputs, ...module.outputs]) assigned.add(port.id);
  return document;
}
// 生成随机身份并检查本次会话分配过的 ID，重复时重新生成。
export function newId(): string {
  let id: string;
  do { id = crypto.randomUUID(); } while (assigned.has(id));
  assigned.add(id);
  return id;
}
// 创建带空注释和扩展信息的端口。
export function createPort(name: string, typeId: string): Port {
  return { id: newId(), name, typeId, color: '', comment: '', extensions: {} };
}
// 新增普通模块，用户通过属性面板定义名称和接口。
export function createModule(name: string): Module {
  return { id: newId(), name, comment: "", inputs: [], outputs: [], extensions: {}, parentId: '', subgraph: false };
}
