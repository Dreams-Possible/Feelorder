// 两个编辑器共用的属性浮窗、颜色和扩展字段文案。
import { registerTranslations, useI18n } from "../../../framework/i18n";

registerTranslations({
    "zh-CN": {
        "property.done": "已应用",
        "property.pending": "扩展字段尚未应用，请先应用或放弃修改。",
        "property.discard": "放弃修改",
        "property.properties": "属性",
        "property.closeProperties": "关闭属性",
        "property.resizeProperties": "调整属性窗口大小",
        "property.dragResize": "拖动调整大小",
        "property.reset": "恢复默认",
        "property.extensions": "扩展字段",
        "property.apply": "应用扩展字段",
        "property.invalidJson": "请输入有效的 JSON 对象。",
    },
    "en-US": {
        "property.done": "Applied",
        "property.pending": "Apply or discard the pending extension changes first.",
        "property.discard": "Discard changes",
        "property.properties": "Properties",
        "property.closeProperties": "Close properties",
        "property.resizeProperties": "Resize properties",
        "property.dragResize": "Drag to resize",
        "property.reset": "Reset",
        "property.extensions": "Extensions",
        "property.apply": "Apply extensions",
        "property.invalidJson": "Enter a valid JSON object.",
    },
});

export function usePropertyText() {
    const { translate } = useI18n();
    return (key: string) => translate("property." + key);
}
