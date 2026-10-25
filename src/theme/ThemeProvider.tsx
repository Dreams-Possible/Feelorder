// 主题偏好属于应用设置；独立于契约文档，统一监听系统主题并持久化偏好。
import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { DEFAULT_SETTINGS } from '../settings/defaults';
export type ThemePreference = 'system' | 'light' | 'dark';
const storageKey = 'feelorder.theme';
const ThemeContext = createContext<{ preference: ThemePreference; resolved: 'light' | 'dark'; setPreference: (value: ThemePreference) => void; storageError: boolean } | null>(null);

// 未保存或非法偏好均使用系统默认；存储不可用时仍可在本次会话切换。
function readPreference(): ThemePreference {
  try { const value = localStorage.getItem(storageKey); return value === 'light' || value === 'dark' ? value : 'system'; }
  catch { return DEFAULT_SETTINGS.theme; }
}
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, updatePreference] = useState<ThemePreference>(readPreference);
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const [storageError, setStorageError] = useState(false);
  const resolved = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;
  // 注册一次系统监听并正确清理，切换主题不会重建编辑器或文档。
  useLayoutEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const update = () => setSystemDark(media.matches);
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  // 绘制前切换根标记；样式只从 themes.css 的两套变量读取。
  useLayoutEffect(() => { document.documentElement.dataset.theme = resolved; }, [resolved]);
  function setPreference(value: ThemePreference) {
    updatePreference(value);
    try { localStorage.setItem(storageKey, value); setStorageError(false); }
    catch { setStorageError(true); }
  }
  return <ThemeContext.Provider value={{ preference, resolved, setPreference, storageError }}>{children}</ThemeContext.Provider>;
}
// UI 通过此接口访问主题，不依赖具体颜色值。
export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('主题组件需要 ThemeProvider');
  return theme;
}
