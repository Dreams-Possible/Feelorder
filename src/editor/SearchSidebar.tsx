import ui from '../resources/editor-ui.json';
import { text } from '../resources/messages';
// 活动栏从配置读取声明，注册表只负责把标识映射到已编译的组件。
import { useState } from 'react';
import { ThemeSettings } from '../theme/ThemeSettings';
import { useSettings } from '../settings/SettingsProvider';
import type { Module } from './model';
type PanelProps = { modules: Module[]; select: (id:string)=>void };
function SearchPanel({modules,select}: PanelProps) {
  const [query,setQuery] = useState('');
  const results = query.trim() ? modules.filter(m=>`${m.name} ${m.comment}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) : [];
  return <><input autoFocus aria-label={text('message036')} placeholder={text('message037')} value={query} onChange={e=>setQuery(e.target.value)}/><div className="search-results">{!query.trim() ? <p>{text('message038')}</p> : !results.length ? <p>{text('message039')}</p> : results.map(m=><button key={m.id} onClick={()=>select(m.id)}>{m.name || text('message040')}<small>{m.comment}</small></button>)}</div></>;
}
const panels: Record<string, React.ComponentType<PanelProps>> = {search:SearchPanel, settings:ThemeSettings};
const icons: Record<string, React.ReactNode> = {
  search:<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg>,
  settings:<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path strokeLinejoin="round" d="M9 3h6l.5 2.5 2 1.2 2.4-.8 3 5.2-1.9 1.7v2.4l1.9 1.7-3 5.2-2.4-.8-2 1.2L15 24H9l-.5-2.5-2-1.2-2.4.8-3-5.2L3 14.2v-2.4L1.1 10.1l3-5.2 2.4.8 2-1.2Z" transform="translate(2 0) scale(.83)"/><circle cx="12" cy="11.2" r="3"/></svg>
};
export function SearchSidebar(props: PanelProps) {
  const {config} = useSettings();
  const [panel,setPanel] = useState<string | null>(null);
  const [width,setWidth] = useState(ui.sidebar.width);
  const [drag,setDrag] = useState<{x:number;width:number}|null>(null);
  const active = config.sidebar.find(item=>item.id === panel);
  const Panel = active && panels[active.id];
  const resize=(value:number)=>setWidth(Math.max(ui.sidebar.minWidth,Math.min(ui.sidebar.maxWidth,window.innerWidth-ui.sidebar.canvasReserve,value)));
  return <div className="search-shell"><nav className="activity-bar" aria-label={text('message041')}>
    {config.sidebar.map(item=><button key={item.id} disabled={!panels[item.id]} title={item.label} aria-label={item.label} aria-expanded={panel === item.id} className={`${item.placement === 'bottom' ? 'settings-button' : ''} ${panel === item.id ? 'active' : ''}`} onClick={()=>setPanel(panel === item.id ? null : item.id)}>{icons[item.icon] ?? item.label}</button>)}
    </nav>{active && Panel && <aside className="search-panel" style={{width}}><div className="sidebar-title">{active.label}</div><Panel {...props}/>
      <div className="sidebar-resizer" role="separator" aria-label={text('message042')} aria-orientation="vertical" aria-valuemin={ui.sidebar.minWidth} aria-valuemax={ui.sidebar.maxWidth} aria-valuenow={width} tabIndex={0}
        onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();resize(width+(e.key==='ArrowRight'?ui.sidebar.step:-ui.sidebar.step));}}}
        onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);setDrag({x:e.clientX,width});}}
        onPointerMove={e=>{if(drag)resize(drag.width+e.clientX-drag.x);}}
        onPointerUp={e=>{setDrag(null);e.currentTarget.releasePointerCapture(e.pointerId);}} onPointerCancel={()=>setDrag(null)}/>
    </aside>}</div>;
}
