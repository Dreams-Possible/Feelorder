// 显示设置直接投影后端快照，不另建本地持久化副本。
import { useLayoutEffect, type ReactNode } from 'react';
import { useSettings } from './SettingsProvider';
export function DisplaySettingsProvider({children}: {children: ReactNode}) {
  const {config} = useSettings();
  useLayoutEffect(() => { document.documentElement.dataset.resizeStyle = config.values.resizeStyle; },[config.values.resizeStyle]);
  return children;
}
