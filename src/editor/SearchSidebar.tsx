// 可折叠的搜索活动栏；宽度属于界面状态，不写入契约文档。
import { useState } from 'react';
import { ThemeSettings } from '../theme/ThemeSettings';
import type { Module } from './model';

export function SearchSidebar({ modules, select }: { modules: Module[]; select: (id: string) => void }) {
  const [panel, setPanel] = useState<'search' | 'settings' | null>(null);
  const [width, setWidth] = useState(260);
  const [query, setQuery] = useState('');
  const [drag, setDrag] = useState<{ x: number; width: number } | null>(null);
  const results = query.trim() ? modules.filter(m => `${m.name} ${m.comment}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) : [];
  // 拖动和键盘调节共用边界，给中间画布保留操作空间。
  const resize = (value: number) => setWidth(Math.max(180, Math.min(480, window.innerWidth - 400, value)));
  return <div className="search-shell">
    <nav className="activity-bar" aria-label="侧边栏"><button title="搜索" aria-label="搜索" aria-expanded={panel === 'search'} className={panel === 'search' ? 'active' : ''} onClick={() => setPanel(panel === 'search' ? null : 'search')}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg>
    </button><button className={`settings-button ${panel === 'settings' ? 'active' : ''}`} title="系统设置" aria-label="系统设置" aria-expanded={panel === 'settings'} onClick={() => setPanel(panel === 'settings' ? null : 'settings')}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path strokeLinejoin="round" d="M9 3h6l.5 2.5 2 1.2 2.4-.8 3 5.2-1.9 1.7v2.4l1.9 1.7-3 5.2-2.4-.8-2 1.2L15 24H9l-.5-2.5-2-1.2-2.4.8-3-5.2L3 14.2v-2.4L1.1 10.1l3-5.2 2.4.8 2-1.2Z" transform="translate(2 0) scale(.83)"/><circle cx="12" cy="11.2" r="3"/></svg></button></nav>
    {panel && <aside className="search-panel" style={{ width }}>{panel === 'settings' ? <><div className="sidebar-title">系统设置</div><ThemeSettings /></> : <><div className="sidebar-title">搜索模块</div>
      <input autoFocus aria-label="搜索模块" placeholder="搜索名称或说明…" value={query} onChange={e => setQuery(e.target.value)} />
      <div className="search-results">{!query.trim() ? <p>输入关键词查找模块</p> : !results.length ? <p>没有找到匹配的模块</p> : results.map(m => <button key={m.id} onClick={() => select(m.id)}>{m.name || '未命名模块'}<small>{m.comment}</small></button>)}</div>
      </>}
      <div className="sidebar-resizer" role="separator" aria-label="侧边栏宽度" aria-orientation="vertical" aria-valuemin={180} aria-valuemax={480} aria-valuenow={width} tabIndex={0}
        onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); resize(width + (e.key === 'ArrowRight' ? 20 : -20)); } }}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDrag({ x: e.clientX, width }); }}
        onPointerMove={e => { if (drag) resize(drag.width + e.clientX - drag.x); }}
        onPointerUp={e => { setDrag(null); e.currentTarget.releasePointerCapture(e.pointerId); }} onPointerCancel={() => setDrag(null)} />
    </aside>}
  </div>;
}
