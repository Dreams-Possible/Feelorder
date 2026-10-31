// 主题优先读取桌面窗口状态，浏览器媒体查询仅作为回退来源。
import { text } from '../resources/messages';
import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { useSettings } from '../settings/SettingsProvider';
export type ThemePreference = 'system' | 'light' | 'dark';
const ThemeContext = createContext<{ resolved: 'light' | 'dark' } | null>(null);
export function ThemeProvider({children}: {children: ReactNode}) {
  const {config} = useSettings();
  const [systemDark,setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const preference = config.values.theme;
  const resolved = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference as 'light' | 'dark';
  useLayoutEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    let disposed = false;
    let nativeAvailable = false;
    let eventReceived = false;
    let unlisten: (() => void) | undefined;
    // 原生来源可用后，WebView 的配色偏好不再覆盖系统状态。
    const fallback = () => { if (!disposed && !nativeAvailable) setSystemDark(media.matches); };
    const report = (error: unknown) => { void invoke('log_frontend', {level:'error', message:String(error)}).catch(console.error); };
    media.addEventListener('change',fallback); fallback();
    if (isTauri()) {
      const window = getCurrentWindow();
      // 先订阅再取初值，避免初始化过程中漏掉系统主题变更。
      void (async () => {
        try {
          const stop = await window.onThemeChanged(({payload}) => {
            if (disposed) return;
            nativeAvailable = true; eventReceived = true; setSystemDark(payload === 'dark');
          });
          if (disposed) { stop(); return; }
          unlisten = stop;
        } catch(error) { report(error); }
        if (disposed) return;
        try {
          const theme = await window.theme();
          if (!disposed && !eventReceived && theme !== null) {
            nativeAvailable = true; setSystemDark(theme === 'dark');
          }
        } catch(error) { report(error); }
      })();
    }
    return () => { disposed = true; unlisten?.(); media.removeEventListener('change',fallback); };
  },[]);
  // 手动浅色/深色只控制应用配色，跟随模式持续使用系统主题状态。
  useLayoutEffect(() => { document.documentElement.dataset.theme = resolved; },[resolved]);
  return <ThemeContext.Provider value={{resolved}}>{children}</ThemeContext.Provider>;
}
export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error(text('message074'));
  return value;
}
