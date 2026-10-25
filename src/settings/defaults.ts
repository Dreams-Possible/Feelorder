// 所有应用设置的默认值集中定义，新增设置需同时提供默认选项并接入总重置。
export const DEFAULT_SETTINGS = { theme: 'system', resizeStyle: 'edges' } as const;
export type ResizePreference = 'edges' | 'handles';
