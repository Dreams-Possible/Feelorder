// 管理内置主题及应用窗口的主题偏好。
import {
    createContext,
    useContext,
    useState,
} from "react";
import type { ReactNode } from "react";

import "./dark.css";
import "./light.css";

// 应用内置的两种外观。
export type Theme = "dark" | "light";

// 设置页可读取当前外观并切换主题。
interface ThemeControls {
    theme: Theme;
    setTheme: (theme: Theme) => void;
}

// 单独保存外观偏好，与显示语言互不影响。
const preferenceKey = "feelorder.theme";
// 让组件读取同一份主题状态。
const ThemeContext = createContext<ThemeControls | null>(null);

// 在首次渲染前恢复主题，使窗口按保存的配色绘制。
export function initializeTheme() {
    let theme: Theme = "dark";
    try {
        if (window.localStorage.getItem(preferenceKey) === "light") {
            theme = "light";
        }
    } catch {
        // 无法读取本地偏好时使用默认深色主题。
    }
    document.documentElement.dataset.theme = theme;
    return theme;
}

// 同步当前主题、页面配色和本地偏好。
export function ThemeProvider(
    {
        children,
        initialTheme,
    }: {
        children: ReactNode;
        initialTheme: Theme;
    },
) {
    const [
        theme,
        updateTheme,
    ] = useState(initialTheme);

    // 立即更新页面配色，并保存供下次启动使用。
    function setTheme(nextTheme: Theme) {
        document.documentElement.dataset.theme = nextTheme;
        updateTheme(nextTheme);
        try {
            window.localStorage.setItem(
                preferenceKey,
                nextTheme,
            );
        } catch {
            // 保存失败时仍保留本次会话的主题。
        }
    }

    const controls = {
        theme,
        setTheme,
    };

    return (
        <ThemeContext.Provider value={controls}>
            {children}
        </ThemeContext.Provider>
    );
}

// 提供读取和切换主题的统一入口。
export function useTheme() {
    const controls = useContext(ThemeContext);
    if (controls === null) {
        throw new Error("useTheme requires ThemeProvider");
    }
    return controls;
}
