// 按文档规范读写 ZIP 内的四份 UTF-8 JSON 文件。
import {
    unzipSync,
    zipSync,
} from "fflate";
import type { UnzipFileInfo } from "fflate";
import type { Diagram } from "./model";
import { validate } from "./validate";

const parts = [
    "modules",
    "connections",
    "layout",
    "types",
] as const;

// 读取各文件的主数组，根对象中未识别的字段仍保留在原文件中。
export function decode(bytes: number[]): Diagram {
    const names = new Set<string>();

    // 同名文件会在解压时互相覆盖，必须在覆盖前报告错误。
    function checkEntry(entry: UnzipFileInfo) {
        if (names.has(entry.name)) {
            throw new Error(`${entry.name} 重复`);
        }
        names.add(entry.name);
        return true;
    }

    const files = unzipSync(
        Uint8Array.from(bytes),
        { filter: checkEntry },
    );
    const decoder = new TextDecoder(
        "utf-8",
        { fatal: true },
    );
    const fileRoots: Diagram["fileRoots"] = {};

    // 主数组只保存一份，剩余的 ZIP 条目作为附件原样保留。
    function readPart(name: typeof parts[number]) {
        const path = `${name}.json`;
        if (!files[path]) {
            throw new Error(`缺少 ${path}`);
        }
        let root;
        try {
            root = JSON.parse(decoder.decode(files[path]));
        } catch (error) {
            throw new Error(`${path} 解析失败：${String(error)}`);
        }
        if (!root || typeof root !== "object" || Array.isArray(root)) {
            throw new Error(`${path} 根节点应为对象`);
        }
        const values = root[name];
        delete root[name];
        fileRoots[name] = root;
        delete files[path];
        return values;
    }

    const diagram: Diagram = {
        modules: readPart("modules"),
        connections: readPart("connections"),
        layout: readPart("layout"),
        types: readPart("types"),
        fileRoots,
        attachments: files,
    };
    validate(diagram);
    return diagram;
}

// 写入前校验修改结果，并将各主数组放回对应的根对象。
export function encode(diagram: Diagram): number[] {
    validate(diagram);
    const encoder = new TextEncoder();
    const files = { ...diagram.attachments };
    for (const name of parts) {
        const root = {
            ...diagram.fileRoots[name],
            [name]: diagram[name],
        };
        const json = JSON.stringify(
            root,
            null,
            2,
        );
        files[`${name}.json`] = encoder.encode(json);
    }
    // 所有条目（包括附件）统一使用 ZIP Store。
    return Array.from(zipSync(files, { level: 0 }));
}
