// 数据类型活动、画布和属性表单的中英文文案。
import { registerTranslations, useI18n } from "../../framework/i18n";

registerTranslations({
    "zh-CN": {
        types: "数据类型",
        "types.canvas": "类型画布",
        "types.root": "全部类型",
        "types.noFile": "新建或打开文档后即可管理数据类型。",
        "types.empty": "当前文档没有类型，点击“添加类型”开始。",
        "types.unnamed": "未命名类型",
        "types.new": "新类型",
        "types.add": "添加类型",
        "types.enter": "进入类型",
        "types.properties": "类型属性",
        "types.name": "类型名称",
        "types.color": "类型颜色",
        "types.parent": "所属类型",
        "types.id": "类型标识",
        "types.remove": "删除类型",
        "types.hasChildren": "请先删除子类型。",
        "types.inUse": "请先解除端口对该类型的引用。",
        "types.usage": "引用端口数",
        "types.used": "个端口引用",
        "types.total": "个类型",
        "types.top": "个顶层类型",
        "types.fit": "适应画布",
        "types.more": "更多操作",
        "types.zoomIn": "放大",
        "types.zoomOut": "缩小",
    },
    "en-US": {
        types: "Data Types",
        "types.canvas": "Type Canvas",
        "types.root": "All types",
        "types.noFile": "Create or open a document to manage data types.",
        "types.empty": "Choose Add type to create the first type.",
        "types.unnamed": "Unnamed type",
        "types.new": "New type",
        "types.add": "Add type",
        "types.enter": "Enter type",
        "types.properties": "Type properties",
        "types.name": "Type name",
        "types.color": "Type color",
        "types.parent": "Parent type",
        "types.id": "Type ID",
        "types.remove": "Delete type",
        "types.hasChildren": "Remove child types first.",
        "types.inUse": "Remove port references first.",
        "types.usage": "Ports using this type",
        "types.used": "port references",
        "types.total": "types",
        "types.top": "top-level types",
        "types.fit": "Fit view",
        "types.more": "More actions",
        "types.zoomIn": "Zoom in",
        "types.zoomOut": "Zoom out",
    },
});

export function useTypeText() {
    const { translate } = useI18n();
    return (key: string) => translate("types." + key);
}
