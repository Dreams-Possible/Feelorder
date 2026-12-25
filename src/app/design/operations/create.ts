// 新建模块、端口及连接使用独立编号，改名不改变关联关系。
import type {
    Module,
    Port,
} from "../../share/document";
import { newId } from "../../share/document/id";

export { newId };

// 创建带空注释和扩展信息的端口。
export function createPort(
    name: string,
    typeId: string,
    used?: ReadonlySet<string>,
): Port {
    return {
        id: newId(used),
        name,
        typeId,
        color: "",
        comment: "",
        extensions: {},
    };
}
// 新增模块，用户通过属性面板定义名称和接口。
export function createModule(name: string, used?: ReadonlySet<string>): Module {
    return {
        id: newId(used),
        name,
        comment: "",
        content: "",
        inputs: [],
        outputs: [],
        extensions: {},
        parentId: "",
    };
}
