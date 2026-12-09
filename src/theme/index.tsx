// 管理内置主题和当前会话的外观。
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

// 让组件读取同一份主题状态。
const ThemeContext = createContext<ThemeControls | null>(null);

// 每次启动使用默认深色主题，切换结果仅保留在当前会话。
export function ThemeProvider({ children }: { children: ReactNode }) {
    const [
        theme,
        updateTheme,
    ] = useState<Theme>("dark");

    // 立即更新页面配色及供组件读取的主题状态。
    function setTheme(nextTheme: Theme) {
        document.documentElement.dataset.theme = nextTheme;
        updateTheme(nextTheme);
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
