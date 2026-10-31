import ui from '../resources/editor-ui.json';
import { text } from '../resources/messages';
// 应用配置协议：设置声明、当前值与默认值来自同一后端快照。
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
export interface SettingsConfig {
  values: Record<string, string>;
  defaults: Record<string, string>;
  sections: { id: string; label: string; settings: { key: string; label: string; options: {value: string; label: string}[] }[] }[];
  sidebar: {id: string; label: string; icon: string; placement: string}[];
  labels: { defaultSuffix: string; reset: string };
}
// 设置修改和恢复均使用固定对象字段，值保持字符串类型。
export interface SettingsPatch { reset: boolean; values: Record<string,string> }
const Context = createContext<{config: SettingsConfig; update: (patch: SettingsPatch) => void; error: string} | null>(null);
// 缓存最新有效快照；串行轮询让磁盘修改和其他实例的设置实时进入界面。
export function SettingsProvider({children}: {children: ReactNode}) {
  const [config,setConfig] = useState<SettingsConfig | null>(null);
  const [error,setError] = useState('');
  // 全局异常只转发一次；日志失败留在控制台，避免递归上报。
  useEffect(() => {
    if (!isTauri()) return;
    const record = (message: string) => { void invoke('log_frontend',{level:'error',message}).catch(console.error); };
    const error = (event: ErrorEvent) => record(event.error?.stack ?? event.message);
    const rejection = (event: PromiseRejectionEvent) => record(String(event.reason));
    window.addEventListener('error',error);
    window.addEventListener('unhandledrejection',rejection);
    return () => {window.removeEventListener('error',error);window.removeEventListener('unhandledrejection',rejection);};
  },[]);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function reload() {
      try {
        if (!isTauri()) throw new Error(text('message071'));
        const next = await invoke<SettingsConfig>('settings_read');
        if (alive) { setConfig(old => JSON.stringify(old) === JSON.stringify(next) ? old : next); setError(''); }
      } catch(e) { if (alive) setError(String(e)); }
      if (alive) timer = setTimeout(reload, ui.settingsPollMs);
    }
    void reload();
    return () => { alive = false; clearTimeout(timer); };
  }, []);
  function update(patch: SettingsPatch) {
    void invoke<SettingsConfig>('settings_update',{patch}).then(next => {setConfig(next);setError('');}).catch(e=>setError(String(e)));
  }
  if (!config) return <div className="startup-message" role="status">{error || text('message072')}</div>;
  return <Context.Provider value={{config,update,error}}>{children}{error && <div className="application-error" role="alert">{error}</div>}</Context.Provider>;
}
export function useSettings() {
  const value = useContext(Context);
  if (!value) throw new Error(text('message073'));
  return value;
}
