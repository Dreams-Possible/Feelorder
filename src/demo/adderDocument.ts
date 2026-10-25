// 独立演示数据工厂：仅由应用启动入口选择，编辑器无需了解加法器业务。
import { createPort, newId, type Module, type ContractDocument, type DataType, type Port, type Connection } from "../editor/model";
// 创建左右多端口的加法器声明；本函数不执行求和。
export function createAdder(typeId: string): Module {
  return { id: newId(), name: '加法器', comment: '接收 a 与 b，输出两者之和 sum。', inputs: [createPort('a', typeId), createPort('b', typeId)], outputs: [createPort('sum', typeId)], extensions: {} };
}
// 建立输入数据 → 加法器 → 结果观察的初始文档。
export function createExample(): ContractDocument {
  const numberType: DataType = { id: newId(), name: 'int16', color: '#79a7ef', extensions: {} };
  const textType: DataType = { id: newId(), name: 'string', color: '#50c3a0', extensions: {} };
  const source: Module = { id: newId(), name: '输入数据', comment: '为加法器提供两个输入。', inputs: [], outputs: [createPort('a', numberType.id), createPort('b', numberType.id)], extensions: {} };
  const adder = createAdder(numberType.id);
  const result: Module = { id: newId(), name: '结果观察', comment: '接收加法器的求和结果。', inputs: [createPort('sum', numberType.id)], outputs: [], extensions: {} };
  // 用对象身份建立示例连接，避免依赖显示名称。
  const connect = (from: Module, out: Port, to: Module, input: Port): Connection => ({ id: newId(), from: { moduleId: from.id, portId: out.id }, to: { moduleId: to.id, portId: input.id }, comment: '' });
  return { modules: [source, adder, result], types: [numberType, textType], connections: [connect(source, source.outputs[0], adder, adder.inputs[0]), connect(source, source.outputs[1], adder, adder.inputs[1]), connect(adder, adder.outputs[0], result, result.inputs[0])], layout: [{ moduleId: source.id, position: { x: 40, y: 150 } }, { moduleId: adder.id, position: { x: 390, y: 80 } }, { moduleId: result.id, position: { x: 740, y: 170 } }] };
}
