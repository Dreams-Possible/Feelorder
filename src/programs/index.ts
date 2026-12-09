import { createProgramRegistry } from "../frame/program";
import { settings } from "./settings";
import { testProgram } from "./test-program";

// 在应用启动时集中注册，程序模块本身只提供声明。
const {
    registerActivityBarItem,
    registerPrimarySidebarView,
    registerSecondarySidebarView,
    registerFrontScreenItem,
    registerStatusBarItem,
    getContributions,
} = createProgramRegistry();

registerActivityBarItem(settings.activityBarItem);
registerFrontScreenItem(settings.frontScreenItem);
registerSecondarySidebarView(settings.secondarySidebarView);
registerStatusBarItem(settings.statusBarItem);

registerActivityBarItem(testProgram.activityBarItem);
registerPrimarySidebarView(testProgram.primarySidebarView);
registerSecondarySidebarView(testProgram.secondarySidebarView);
registerStatusBarItem(testProgram.statusBarItem);

// 交给框架一份完整的启动注册结果。
export const programContributions = getContributions();
