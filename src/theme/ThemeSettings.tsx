// 通用设置表单按配置声明生成；默认提示只在显示时拼接。
import { useSettings } from '../settings/SettingsProvider';
export function ThemeSettings() {
  const {config,update,error} = useSettings();
  return <section className="theme-settings">
    {config.sections.map(section => <div key={section.id}><h2>{section.label}</h2>
      {section.settings.map(setting => <fieldset key={setting.key}><legend>{setting.label}</legend>
        {setting.options.map(option => <label key={option.value}><input type="radio" name={setting.key} checked={config.values[setting.key] === option.value} onChange={() => update({reset:false,values:{[setting.key]:option.value}})}/>{option.label}{config.defaults[setting.key] === option.value ? config.labels.defaultSuffix : ''}</label>)}
      </fieldset>)}
    </div>)}
    <button className="reset-settings" onClick={() => update({reset:true,values:{}})}>{config.labels.reset}</button>
    {error && <p role="alert">{error}</p>}
  </section>;
}
