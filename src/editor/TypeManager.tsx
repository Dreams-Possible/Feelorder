// 当前文档的数据类型目录；通过回调更新文档，身份保持稳定。
import { useState } from 'react';
import type { DataType } from './model';
import { text } from '../resources/messages';
import { ExtensionEditor } from './ExtensionEditor';
import { DEFAULT_PORT_COLOR } from './colors';

export function TypeManager({types,usage,add,update,remove}: {
  types:DataType[]; usage:ReadonlyMap<string,number>; add:()=>string;
  update:(type:DataType)=>void; remove:(id:string)=>void;
}) {
  const [selectedId,setSelectedId]=useState(types[0]?.id??'');
  const selected=types.find(type=>type.id===selectedId)??types[0];
  const count=selected?(usage.get(selected.id)??0):0;
  return <div className="type-manager">
    <div className="inspector-heading"><strong>{text('dataTypes')}</strong><button onClick={()=>setSelectedId(add())}>{text('addDataType')}</button></div>
    <div className="inspector-body">
      {/* 名称可重复；目录按钮和端口引用均使用稳定 ID。 */}
      <div className="type-list">{types.map(type=><button key={type.id} aria-pressed={selected?.id===type.id} onClick={()=>setSelectedId(type.id)}><span className="port-dot" style={{background:type.color||DEFAULT_PORT_COLOR}}/>{type.name||text('unnamedDataType')}</button>)}</div>
      {!selected?<p>{text('emptyDataTypes')}</p>:<section key={selected.id} className="type-properties">
        <label>{text('dataTypeName')}<input value={selected.name} onChange={event=>update({...selected,name:event.target.value})}/></label>
        <details className="secondary-settings"><summary>{text('dataTypeColor')}</summary>
          <div className="color-controls"><input aria-label={text('dataTypeColor')} type="color" value={selected.color||DEFAULT_PORT_COLOR} onChange={event=>update({...selected,color:event.target.value})}/><button onClick={()=>update({...selected,color:''})}>{text('defaultTypeColor')}</button></div>
        </details>
        <details className="identity"><summary>{text('dataTypeId')}</summary><code>{selected.id}</code></details>
        <ExtensionEditor value={selected.extensions} onChange={extensions=>update({...selected,extensions})}/>
        <p role="status">{text('dataTypeUsage').replace('{count}',String(count))}</p>
        {/* 检查整份文档所有层级，防止删除后留下端口悬空类型引用。 */}
        {count>0&&<p>{text('dataTypeInUse')}</p>}
        <button className="delete-button" disabled={count>0} onClick={()=>remove(selected.id)}>{text('deleteDataType')}</button>
      </section>}
    </div>
  </div>;
}
