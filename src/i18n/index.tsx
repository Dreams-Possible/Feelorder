// 加载内置语言资源并同步应用的当前显示语言。
import {
    createContext,
    useContext,
    useEffect,
    useState,
} from "react";
import type { ReactNode } from "react";

import zhCN from "./frame/zh-CN.json";
import enUS from "./frame/en-US.json";

// 应用内置的显示语言。
export type Language = "zh-CN" | "en-US";
// 从中文资源提取可用的翻译键。
type MessageKey = keyof typeof zhCN;
// 按占位符名称提供替换文本。
type MessageParams = Readonly<Record<string, string>>;
// 按语言选择文案，并检查英文资源是否覆盖中文键。
const messages: Record<Language, Readonly<Record<MessageKey, string>>> = {
    "zh-CN": zhCN,
    "en-US": enUS,
};
// 首次启动及翻译缺失时使用英文。
const defaultLanguage: Language = "en-US";
// 使用独立键保存显示语言偏好。
const preferenceKey = "feelorder.displayLanguage";

// 供组件读取、切换语言及查询文案。
interface I18n {
    language: Language;
    setLanguage: (language: Language) => void;
    translate: (
        key: MessageKey,
        params?: MessageParams,
    ) => string;
}

// 向组件树共享当前语言。
const I18nContext = createContext<I18n | null>(null);

// 恢复已保存且仍受支持的语言。
function readLanguage(): Language {
    try {
        const saved = window.localStorage.getItem(preferenceKey);
        if (
            saved === "zh-CN"
            || saved === "en-US"
        ) {
            return saved;
        }
    } catch {
        // 本地存储不可用时仍可在本次会话切换语言。
    }
    return defaultLanguage;
}

// 维护显示语言，同时同步页面语言和本地偏好。
export function I18nProvider({ children }: { children: ReactNode }) {
    const [
        language,
        setLanguage,
    ] = useState(readLanguage);

    // 同步辅助技术使用的页面语言，并保存用户选择。
    function syncLanguage() {
        document.documentElement.lang = language;
        try {
            window.localStorage.setItem(
                preferenceKey,
                language,
            );
        } catch {
            // 持久化失败不影响当前界面语言。
        }
    }

    useEffect(
        syncLanguage,
        [language],
    );

    // 查找当前语言的文案，缺失时依次使用默认语言和键名。
    function translate(
        key: MessageKey,
        params?: MessageParams,
    ) {
        const message = messages[language][key]
            ?? messages[defaultLanguage][key]
            ?? key;

        // 保留没有提供对应参数的占位符。
        function replacePlaceholder(
            placeholder: string,
            name: string,
        ) {
            return params?.[name] ?? placeholder;
        }

        return message.replace(
            /\{(\w+)\}/g,
            replacePlaceholder,
        );
    }

    const i18n = {
        language,
        setLanguage,
        translate,
    };

    return (
        <I18nContext.Provider value={i18n}>
            {children}
        </I18nContext.Provider>
    );
}

// 让组件订阅语言变化并获取翻译接口。
export function useI18n() {
    const i18n = useContext(I18nContext);
    if (i18n === null) {
        throw new Error("useI18n requires I18nProvider");
    }
    return i18n;
}
