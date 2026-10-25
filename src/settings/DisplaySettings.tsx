// UI 显示偏好独立保存，切换缩放提示不改变节点位置、尺寸或文档内容。
import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { DEFAULT_SETTINGS, type ResizePreference } from './defaults';
const key = 'feelorder.resizeStyle';
const Context = createContext<{ preference: ResizePreference; setPreference: (value: ResizePreference) => void; error: boolean } | null>(null);
// 未设置或不认识的值均使用默认选项。
function read(): ResizePreference {
  try { const value = localStorage.getItem(key); return value === 'handles' ? value : DEFAULT_SETTINGS.resizeStyle; } catch { return DEFAULT_SETTINGS.resizeStyle; }
}
export function DisplaySettingsProvider({ children }: { children: ReactNode }) {
  const [preference, update] = useState<ResizePreference>(read);
  const [error, setError] = useState(false);
  const resolved = preference;
  useLayoutEffect(() => { document.documentElement.dataset.resizeStyle = resolved; }, [resolved]);
  function setPreference(value: ResizePreference) {
    update(value);
    try { if (value === DEFAULT_SETTINGS.resizeStyle) localStorage.removeItem(key); else localStorage.setItem(key, value); setError(false); }
    catch { setError(true); }
  }
  return <Context.Provider value={{ preference, setPreference, error }}>{children}</Context.Provider>;
}
// 供系统设置表单访问，画布直接读取根标记对应的样式。
export function useDisplaySettings() {
  const value = useContext(Context);
  if (!value) throw new Error('需要 DisplaySettingsProvider');
  return value;
}
