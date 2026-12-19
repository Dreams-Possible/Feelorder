// 新建模块、端口及连接使用独立编号，改名不改变关联关系。
import type {
    Module,
    Port,
} from "../../share/document";
// 生成独立于用户输入的对象标识。
export function newId() {
    return crypto.randomUUID();
}
// 创建带空注释和扩展信息的端口。
export function createPort(
    name: string,
    typeId: string,
): Port {
    return {
        id: newId(),
        name,
        typeId,
        color: "",
        comment: "",
        extensions: {},
    };
}
// 新增普通模块，用户通过属性面板定义名称和接口。
export function createModule(name: string): Module {
    return {
        id: newId(),
        name,
        comment: "",
        content: "",
        inputs: [],
        outputs: [],
        extensions: {},
        parentId: "",
        subgraph: false,
    };
}
