// 新建对象时在所属编号范围内检查冲突。批量创建时由调用方维护已分配的编号。
export function newId(used?: ReadonlySet<string>): string {
    let id = crypto.randomUUID();
    while (used?.has(id)) id = crypto.randomUUID();
    return id;
}
