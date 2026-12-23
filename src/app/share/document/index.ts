// 协调工作区的当前文档与编辑历史，文件读写仍由工作区管理。
import { WorkError } from "../../../framework/work";
import { SpaceFile } from "../../../workspace";
import { History } from "../history";

import {
    decode,
    encode,
} from "./codec";
import config from "./config.json";
import type { Diagram } from "./model";

export type * from "./model";

// 每份新文档都独立持有四组数据、附加字段和附件，首次保存时再编码。
function create(): Diagram {
    return {
        modules: [],
        connections: [],
        types: [],
        layout: [],
        fileRoots: {},
        attachments: {},
    };
}

const content = SpaceFile.registerFormat({
    create,
    decode,
    encode,
});

// 焦点停留在同一个文本框期间，仅保留初值与最后一次成功写入的文字。
interface TextEdit {
    initial: string;
    latest: string;
}

let fileId: number | undefined;
let history: History<Diagram> | undefined;
let editingText: TextEdit | undefined;

// 只在工作区成功切换或关闭文档时更换历史，普通编辑和保存仍属于同一个文件。
function syncDocument() {
    const file = content.read();
    if (file?.id === fileId) return;

    fileId = file?.id;
    editingText = undefined;
    if (!file) {
        history = undefined;
        return;
    }
    history = new History(
        file.data,
        config.historyCapacity,
    );
}

content.subscribe(syncDocument);
syncDocument();

// 回到原文字时不产生新版本，保留原有的恢复记录。
function recordText(diagram: Diagram) {
    if (!editingText || editingText.latest === editingText.initial) return;
    history?.record(diagram);
    editingText.initial = editingText.latest;
}

// 文本输入实时更新画布，只在离开输入框时记录结果。保存不打断本次输入。
function beginTextEdit(initial: string) {
    if (!history) return;
    const edit = {
        initial,
        latest: initial,
    };
    editingText = edit;

    // 切换文件后忽略旧表单的失焦事件，避免串入新文档。
    return function finishTextEdit() {
        if (edit !== editingText) return;
        const file = content.read();
        if (file) recordText(file.data);
        editingText = undefined;
    };
}

// 仅合并明确来自文本框的更新，独立的画布操作始终单独记一步。
function update(
    change: (diagram: Diagram) => Diagram,
    textValue?: string,
) {
    const before = content.read();
    content.update(change);
    const after = content.read();
    if (!before || !after || after.data === before.data) return;
    if (editingText && textValue !== undefined) {
        editingText.latest = textValue;
        return;
    }
    // 若拖动等操作在文本失焦前完成，先保留该操作之前的文字结果。
    recordText(before.data);
    history?.record(after.data);
}

// 还原使用工作区原有的未保存标记，绕过常规编辑记录，避免覆盖可恢复的版本。
function restore(snapshot: Diagram): boolean {
    if (editingText || !content.read()) return false;
    try {
        content.update(function restoreDiagram() {
            return snapshot;
        });
        return true;
    } catch (error) {
        // 文件操作期间工作区可能拒绝更新，此时历史指针必须留在原处。
        if (error instanceof WorkError) return false;
        throw error;
    }
}

// 每次执行都检查当前文档的历史，菜单打开时的状态可能已经过期。
function undo(): boolean {
    if (!history) return false;
    return history.undo(restore);
}

// 只有指针之后仍有版本时才能恢复。
function redo(): boolean {
    if (!history) return false;
    return history.redo(restore);
}

// 所有设计视图共用文档和历史，关闭编辑器标签时继续保留它们。
export const DiagramData = {
    read: content.read,
    useDocument: content.useDocument,
    subscribe: content.subscribe,
    update,
    beginTextEdit,
    undo,
    redo,
};
