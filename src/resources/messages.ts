// 界面文案资源统一入口，与组件行为和本机配置存储分离。
import messages from './messages.json';
export function text(key: keyof typeof messages): string { return messages[key]; }
