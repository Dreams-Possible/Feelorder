// 同一份文档的各版本共享未修改的数据，调用方须以不可变方式更新快照。
export class History<T> {
    private readonly snapshots: T[];
    private readonly capacity: number;
    private cursor = 0;

    // 容量按可撤销的步数计算，另保留一步操作之前的起始状态。
    constructor(
        initial: T,
        capacity: number,
    ) {
        if (!Number.isSafeInteger(capacity) || capacity < 1) {
            throw new RangeError("历史容量必须为正整数");
        }
        this.snapshots = [initial];
        this.capacity = capacity;
    }

    // 只有实际产生新版本时才丢弃当前位置之后的恢复记录。
    record(next: T): void {
        if (next === this.snapshots[this.cursor]) return;
        this.snapshots.length = this.cursor + 1;
        this.snapshots.push(next);
        if (this.snapshots.length > this.capacity + 1) {
            this.snapshots.shift();
        }
        this.cursor = this.snapshots.length - 1;
    }

    // 文档成功接收快照后才移动指针，失败时可重试同一步。
    private restore(
        index: number,
        apply: (snapshot: T) => boolean,
    ): boolean {
        if (index < 0 || index >= this.snapshots.length) return false;
        if (!apply(this.snapshots[index])) return false;
        this.cursor = index;
        return true;
    }

    // 撤销最近一次编辑。
    undo(apply: (snapshot: T) => boolean): boolean {
        return this.restore(
            this.cursor - 1,
            apply,
        );
    }

    // 恢复上一次撤销的结果。
    redo(apply: (snapshot: T) => boolean): boolean {
        return this.restore(
            this.cursor + 1,
            apply,
        );
    }
}
