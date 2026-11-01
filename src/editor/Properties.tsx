import { text } from '../resources/messages';
// 模块和端口属性面板，以及可复用的扩展字段编辑器。
import { ExtensionEditor } from './ExtensionEditor';
import type { Module, Port, DataType } from './model';
import { portColor } from './colors';

// 属性编辑通过回调更新统一文档；模块 ID 仅供查看。
export function Properties({ module, types, update, addPort, removePort, removeModule }: {
  module: Module; types: DataType[]; update: (module: Module) => void;
  addPort: (direction: 'inputs' | 'outputs') => void; removePort: (id: string) => void; removeModule: () => void;
}) {
  // 在对应方向的端口数组内按稳定 ID 替换端口。
  function updatePort(direction: 'inputs' | 'outputs', port: Port) { update({ ...module, [direction]: module[direction].map(p => p.id === port.id ? port : p) }); }
  return <>
    <div className="inspector-heading"><span>{text('message048')}</span><span className="tag">{text('message049')}</span></div>
    <div className="inspector-body">
      <label>{text('message050')}<input value={module.name} onChange={e => update({ ...module, name: e.target.value })} /></label>
      <details className="secondary-settings"><summary>{text('message021')}</summary><label>{text('message051')}<textarea rows={3} value={module.comment} onChange={e => update({ ...module, comment: e.target.value })} /></label></details>
      <details className="identity"><summary>{text('message052')}</summary><code>{module.id}</code></details>
      <ExtensionEditor value={module.extensions} onChange={extensions => update({ ...module, extensions })} />
      {/* 类型目录为空时保持文档合法，说明为何暂时不能添加端口。 */}
      {!types.length && <p role="status">{text('noTypesForPort')}</p>}
      {(['inputs', 'outputs'] as const).map(direction => <section className="port-section" key={direction}>
        <div className="section-heading"><h3>{direction === 'inputs' ? text('message053') : text('message054')} <span>{module[direction].length}</span></h3><button disabled={!types.length} aria-label={text('addPortLabel').replace('{direction}', direction === 'inputs' ? text('message055') : text('message056'))} onClick={() => addPort(direction)}>＋</button></div>
        {module[direction].map(port => <div className="port-editor" key={port.id}>
          <div className="port-editor-title"><span className="port-dot" style={{ background: portColor(port, types) }} /><input aria-label={text('message057')} value={port.name} onChange={e => updatePort(direction, { ...port, name: e.target.value })} /><button className="icon-button" aria-label={text('removePortLabel').replace('{name}', port.name)} onClick={() => removePort(port.id)}>×</button></div>
          <label>{text('message058')}<select value={port.typeId} onChange={e => updatePort(direction, { ...port, typeId: e.target.value })}>{types.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}</select></label>
          <details className="secondary-settings"><summary>{text('message059')}</summary>
          <label>{text('message060')}<input value={port.comment} onChange={e => updatePort(direction, { ...port, comment: e.target.value })} placeholder={text('message061')} /></label>
          {/* 选择颜色写入端口覆盖值，清除后恢复类型定义的颜色。 */}
          <label>{text('message062')}<div className="color-controls"><input aria-label={text('message062')} type="color" value={portColor(port, types)} onChange={e => updatePort(direction, { ...port, color: e.target.value })} /><button onClick={() => updatePort(direction, { ...port, color: '' })}>{text('message063')}</button></div></label>
          </details>
          <ExtensionEditor value={port.extensions} onChange={extensions => updatePort(direction, { ...port, extensions })} />
        </div>)}
      </section>)}
      <button className="delete-button" onClick={removeModule}>{text('message064')}</button>
    </div>
  </>;
}
