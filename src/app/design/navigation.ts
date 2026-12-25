// 侧栏可以先请求定位再打开画布，画布挂载后读取最后一次请求。
import { useSyncExternalStore } from "react";

// 画布注册、侧栏定位和编辑命令共用同一编辑器编号。
export { moduleCanvasId as canvasId } from "../share/editors";

// 定位信息只属于当前文件的视图，不写入文档。
interface Destination {
    fileId: number;
    moduleId?: string;
}
let destination: Destination | undefined;
const listeners = new Set<() => void>();

// 点击文件名回到根图，点击模块名定位到对应模块。
export function navigate(target: Destination) {
    destination = target;
    for (const notify of listeners) notify();
}

// 解除画布订阅时不影响工作区文件。
function subscribe(notify: () => void) {
    listeners.add(notify);
    return () => {
        listeners.delete(notify);
    };
}

// 获取最近一次由侧栏发起的定位请求。
function read() {
    return destination;
}

// 让已经打开和刚挂载的画布响应相同的导航操作。
export function useDestination() {
    return useSyncExternalStore(
        subscribe,
        read,
    );
}
