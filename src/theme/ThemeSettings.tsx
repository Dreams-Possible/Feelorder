// 活动栏中的主题偏好表单；三种选择对应两套视觉主题。
import { useTheme, type ThemePreference } from './ThemeProvider';
import { useDisplaySettings } from '../settings/DisplaySettings';
import { DEFAULT_SETTINGS } from '../settings/defaults';
export function ThemeSettings() {
  const { preference, resolved, setPreference, storageError } = useTheme();
  const display = useDisplaySettings();
  // 总重置覆盖当前全部设置，保持文档和编辑状态不变。
  function resetAll() { setPreference(DEFAULT_SETTINGS.theme); display.setPreference(DEFAULT_SETTINGS.resizeStyle); }
  return <section className="theme-settings"><h2>外观</h2><fieldset><legend>主题</legend>
    {([['system', '跟随系统（默认）'], ['light', '浅色 · 白天'], ['dark', '深色 · 夜间']] as const).map(([value, label]) => <label key={value}>
      <input type="radio" name="theme" value={value} checked={preference === value} onChange={() => setPreference(value as ThemePreference)} />{label}
    </label>)}
  </fieldset><p>当前显示：{resolved === 'dark' ? '深色' : '浅色'}</p>
    <h2 className="settings-section-title">UI 显示</h2><fieldset><legend>模块缩放提示</legend>
      {([['edges', '加粗边缘线（默认）'], ['handles', '控制点']] as const).map(([value, label]) => <label key={value}>
        <input type="radio" name="resizeStyle" checked={display.preference === value} onChange={() => display.setPreference(value)} />{label}
      </label>)}
    </fieldset><button className="reset-settings" onClick={resetAll}>恢复全部默认设置</button>
    {(storageError || display.error) && <p role="alert">偏好无法保存，本次切换仍有效。</p>}</section>;
}
