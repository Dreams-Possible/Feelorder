import { registerTranslations, useI18n } from "../../framework/i18n";

registerTranslations({
    "zh-CN": {
        search: "搜索",
        "search.placeholder": "在当前文档中搜索",
        "search.noFile": "请先新建或打开文档。",
        "search.hint": "搜索模块、端口、类型、成员和连线中的文字。",
        "search.empty": "没有匹配的结果。",
        "search.clear": "清空搜索",
        "search.count": "条结果",
        "search.unnamed": "未命名",
        "search.module": "模块",
        "search.type": "数据类型",
        "search.connection": "连线",
        "search.name": "名称",
        "search.comment": "注释",
        "search.content": "正文",
        "search.memberName": "成员别名",
        "search.memberComment": "成员注释",
        "search.input": "输入端口",
        "search.output": "输出端口",
        "search.inputComment": "输入注释",
        "search.outputComment": "输出注释",
    },
    "en-US": {
        search: "Search",
        "search.placeholder": "Search current document",
        "search.noFile": "Create or open a document first.",
        "search.hint": "Search text in modules, ports, types, members and connections.",
        "search.empty": "No results found.",
        "search.clear": "Clear search",
        "search.count": "results",
        "search.unnamed": "Unnamed",
        "search.module": "Module",
        "search.type": "Data type",
        "search.connection": "Connection",
        "search.name": "Name",
        "search.comment": "Comment",
        "search.content": "Body",
        "search.memberName": "Member alias",
        "search.memberComment": "Member note",
        "search.input": "Input",
        "search.output": "Output",
        "search.inputComment": "Input note",
        "search.outputComment": "Output note",
    },
});

export function useSearchText() {
    const { translate } = useI18n();
    return (key: string) => translate("search." + key);
}
