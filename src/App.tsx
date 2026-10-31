import ui from './resources/editor-ui.json';
import { text } from './resources/messages';
// 编辑器入口：协调文档编辑、画布交互与属性面板。
import { useCallback, useEffect, useRef, useMemo, useState } from 'react';
import { ReactFlow, Controls, MiniMap, ReactFlowProvider, type Connection as FlowConnection, type Edge, type NodeChange } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { CanvasBackground } from './editor/CanvasBackground';
import { ContractNode, type ContractNodeType } from './editor/ContractNode';
import { SearchSidebar } from './editor/SearchSidebar';
import { useReactFlow } from '@xyflow/react';
import { PropertyWindow } from './editor/PropertyWindow';
import { Properties } from './editor/Properties';
import { createModule, createPort, newId, registerIdentities, type ContractDocument, type Module } from './editor/model';
import './theme/themes.css';
import { ThemeProvider, useTheme } from './theme/ThemeProvider';
import './App.css';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { SettingsProvider } from './settings/SettingsProvider';
import { nodeGeometry } from './editor/nodeGeometry';
import { portPlacements, portHandles } from './editor/graphGeometry';
import { useOverviewViewport } from './editor/useOverviewViewport';
import { DisplaySettingsProvider } from './settings/DisplaySettings';

const nodeTypes = { contract: ContractNode };
const fitViewOptions = { padding: ui.canvas.fitPadding, maxZoom: ui.canvas.overviewMaxZoom };
const deleteKeys = ['Backspace', 'Delete'];

// 管理文档与选择状态，并将文档投影为画布和属性面板。
function Editor({ initialDocument, initialPath, initialWarnings, onOpen, onClose, externalBusy }: { initialDocument: ContractDocument; initialPath: string | null; initialWarnings: string[]; onOpen: (example: boolean) => void; onClose: () => void; externalBusy: boolean }) {
  const { resolved } = useTheme();
  const [document, setDocument] = useState<ContractDocument>(() => registerIdentities(initialDocument));
  const [selectedId, setSelectedId] = useState<string | null>(() => null);
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
  // 选择事件也会由拖动触发；只有显式点击才指定浮窗编辑目标。
  const [editingTarget, setEditingTarget] = useState<{ kind: 'module' | 'edge'; id: string } | null>(null);
  const [notice, setNotice] = useState(initialWarnings.length ? initialWarnings.join('；') : text('message001'));
  const [dirty, setDirty] = useState(false);
  const [path, setPath] = useState(initialPath);
  const [localBusy, setBusy] = useState(false);
  const busy = localBusy || externalBusy;
  const busyRef = useRef(busy); busyRef.current = busy;
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;
  // 操作期间禁用编辑，保存成功后才能清除脏标记。
  async function save(saveAs = false) {
    setBusy(true);
    try {
      const saved = await invoke<{path:string; warnings:string[]} | null>('document_save', {document, saveAs});
      if (saved) {setPath(saved.path);setDirty(false);setNotice([text('message002'), ...saved.warnings].join('；'));}
    } catch(e) { await reportError(e); } finally {setBusy(false);}
  }
  async function leave(action: () => void) {
    if (!dirtyRef.current || await invoke<boolean>('confirm_discard')) action();
  }
  // 关闭原生窗口前确认当前未保存内容；清理异步注册避免重复监听。
  useEffect(() => {
    let disposed = false;
    let off: (()=>void) | undefined;
    void getCurrentWindow().onCloseRequested(async event => {
      event.preventDefault();
      if (busyRef.current) return;
      if (!dirtyRef.current || await invoke<boolean>('confirm_discard')) await getCurrentWindow().destroy();
    }).then(unlisten => {if(disposed) unlisten();else off=unlisten;});
    return () => {disposed=true;off?.();};
  },[]);
  const { fitView, screenToFlowPosition } = useReactFlow();
  // React Flow 的运行时测量数据必须在受控更新间保留，不写入文档布局。
  const [nodeRuntime, setNodeRuntime] = useState<Record<string, { measured?: { width: number; height: number }; dragging?: boolean; width?: number; height?: number }>>({});
  const selected = document.modules.find(m => m.id === selectedId);
  // 内容或位置变动统一标记为未保存；界面测量数据独立存储。
  const change = useCallback((transform: (doc: ContractDocument) => ContractDocument) => {
    setDocument(transform); setDirty(true);
  }, []);

  // 内容索引只随模块变化重建；拖动节点不重复查找所有模块和端口。
  const moduleIndex = useMemo(() => new Map(document.modules.map(module => [module.id, {
    module, inputs: new Map(module.inputs.map(port => [port.id, port])), outputs: new Map(module.outputs.map(port => [port.id, port])),
  }])), [document.modules]);
  const positions = useMemo(() => new Map(document.layout.map(item => [item.moduleId, item.position])), [document.layout]);
  // 端口位置与最小尺寸和运行时宽高相关，位移不改变节点 data/handles 引用。
  const definitions = useMemo(() => new Map(document.modules.map(module => {
    const minimum = nodeGeometry(module);
    const runtime = nodeRuntime[module.id];
    const width = Math.max(minimum.width, runtime?.width ?? 0);
    const height = Math.max(minimum.height, runtime?.height ?? 0);
    const ports = portPlacements(module, height);
    return [module.id, {data: {module, types: document.types, ports}, width, height, handles: portHandles(ports, width)}];
  })), [document.modules, document.types, nodeRuntime]);
  const nodes = useMemo<ContractNodeType[]>(() => document.modules.map(module => {
    const definition = definitions.get(module.id)!;
    return {id: module.id, type: 'contract', ...definition,
      measured: {width: definition.width, height: definition.height},
      position: positions.get(module.id) ?? {x: 0, y: 0},
      selected: module.id === selectedId, dragging: nodeRuntime[module.id]?.dragging,
    };
  }), [document.modules, definitions, positions, selectedId, nodeRuntime]);
  const { minZoom, onMoveEnd } = useOverviewViewport(nodes);
  // 边使用稳定索引定位端口；节点测量和位移不重算连接的业务投影。
  const edges = useMemo<Edge[]>(() => document.connections.map(c => {
    const out = moduleIndex.get(c.from.moduleId)?.outputs.get(c.from.portId);
    const input = moduleIndex.get(c.to.moduleId)?.inputs.get(c.to.portId);
    const valid = !!out && !!input && out.typeId === input.typeId;
    return {id: c.id, source: c.from.moduleId, target: c.to.moduleId, sourceHandle: c.from.portId, targetHandle: c.to.portId,
      selected: selectedEdge === c.id, type: 'default', label: valid ? undefined : text('message003'),
      style: {stroke: valid ? 'var(--edge)' : 'var(--warning)', strokeWidth: selectedEdge === c.id ? 3 : 2},
      labelStyle: {fill: 'var(--warning)'}, labelBgStyle: {fill: 'var(--panel)'}};
  }), [document.connections, moduleIndex, selectedEdge]);
  const mismatchCount = edges.filter(e => e.label).length;

  // 连接资格只取决于输出/输入端口存在且类型 ID 相同。
  function canConnect(c: FlowConnection | Edge) {
    const out = moduleIndex.get(c.source)?.outputs.get(c.sourceHandle ?? '');
    const input = moduleIndex.get(c.target)?.inputs.get(c.targetHandle ?? '');
    return !!out && !!input && out.typeId === input.typeId;
  }
  // 将合法的画布连接事件转换为文档中的连接记录。
  function connect(c: FlowConnection) {
    if (!canConnect(c) || !c.sourceHandle || !c.targetHandle) return;
    const connection = { id: newId(), from: { moduleId: c.source, portId: c.sourceHandle }, to: { moduleId: c.target, portId: c.targetHandle }, comment: '' };
    change(doc => ({ ...doc, connections: [...doc.connections, connection] }));
    setNotice(text('message004'));
  }
  // 接收 React Flow 的测量、拖动和选择事件；测量结果仅留在界面状态。
  const onNodesChange = useCallback((changes: NodeChange<ContractNodeType>[]) => {
    if (changes.some(c => c.type === 'dimensions' || (c.type === 'position' && c.dragging !== undefined))) {
      setNodeRuntime(previous => {
        let next = previous;
        for (const c of changes) {
          if (c.type === 'dimensions' && c.dimensions) {
            const old = next[c.id];
            if (!c.setAttributes && old?.measured?.width === c.dimensions.width && old?.measured?.height === c.dimensions.height) continue;
            // 只有缩放事件写入用户尺寸；普通测量只更新 measured，避免尺寸反馈循环。
            if (next === previous) next = { ...previous };
            next[c.id] = { ...old, measured: c.dimensions,
              ...(c.setAttributes === true || c.setAttributes === "width" ? { width: c.dimensions.width } : {}),
              ...(c.setAttributes === true || c.setAttributes === "height" ? { height: c.dimensions.height } : {}),
            };
          } else if (c.type === 'position' && c.dragging !== undefined && next[c.id]?.dragging !== c.dragging) {
            if (next === previous) next = { ...previous };
            next[c.id] = { ...next[c.id], dragging: c.dragging };
          }
        }
        return next;
      });
    }
    // 拖动开始时 React Flow 先发出选择事件，必须同步，避免位置更新覆盖选择。
    const selections = changes.filter(c => c.type === 'select');
    if (selections.length) {
      setSelectedId(current => {
        const active = selections.find(c => c.type === 'select' && c.selected);
        if (active?.type === 'select') return active.id;
        return selections.some(c => c.type === 'select' && c.id === current && !c.selected) ? null : current;
      });
      if (selections.some(c => c.type === 'select' && c.selected)) setSelectedEdge(null);
    }
    const positionChanges = new Map(changes.flatMap(c => c.type === 'position' && c.position ? [[c.id, c] as const] : []));
    if (!positionChanges.size) return;
    change(doc => ({ ...doc, layout: doc.layout.map(l => {
      const p = positionChanges.get(l.moduleId);
      return p?.type === 'position' && p.position && (p.position.x !== l.position.x || p.position.y !== l.position.y)
        ? { ...l, position: p.position } : l;
    }) }));
  }, [change]);
  // 通过身份替换模块内容，名称修改不影响引用。
  function update(module: Module) {
    change(doc => ({ ...doc, modules: doc.modules.map(m => m.id === module.id ? module : m) }));
  }
  // 创建通用模块并安排初始位置，业务内容由用户填写。
  function addModule() {
    const module = createModule(text('message005'));
    change(doc => ({ ...doc, modules: [...doc.modules, module], layout: [...doc.layout, { moduleId: module.id, position: screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 }) }] }));
    setSelectedId(module.id); setSelectedEdge(null); setEditingTarget({ kind: 'module', id: module.id }); setNotice(text('message006'));
  }
  // 删除模块时一并移除当前文档中关联的布局和连接。
  function removeModules(ids: string[]) {
    change(doc => ({ ...doc, modules: doc.modules.filter(m => !ids.includes(m.id)), layout: doc.layout.filter(l => !ids.includes(l.moduleId)), connections: doc.connections.filter(c => !ids.includes(c.from.moduleId) && !ids.includes(c.to.moduleId)) }));
    setSelectedId(null); setNotice(text('message007'));
  }
  // 新增端口后通知画布重新测量连接点。
  function addPort(direction: 'inputs' | 'outputs') {
    if (!selected) return;
    // 操作层也检查类型，防止绕过按钮或过期状态生成不可保存的引用。
    const type = document.types[0];
    if (!type) { setNotice(text('noTypesForPort')); return; }
    const port = createPort(direction === 'inputs' ? 'input' : 'output', type.id);
    update({ ...selected, [direction]: [...selected[direction], port] });
  }
  // 删除端口及其关联连线，并重新测量剩余连接点。
  function removePort(id: string) {
    if (!selected) return;
    change(doc => ({ ...doc, modules: doc.modules.map(m => m.id === selected.id ? { ...m, inputs: m.inputs.filter(p => p.id !== id), outputs: m.outputs.filter(p => p.id !== id) } : m), connections: doc.connections.filter(c => !(c.from.moduleId === selected.id && c.from.portId === id) && !(c.to.moduleId === selected.id && c.to.portId === id)) }));
  }
  // 页面由工具栏、模块导航、画布、属性区域和状态栏组成。
  return <div className="editor">
    <header className="app-header">
      <div className="brand"><span className="brand-mark">{ui.product.mark}</span>{ui.product.name}</div>
      <div className="document-title" title={path ?? ''}>{path?.split(/[\\/]/).pop() ?? text('message008')} <span className={dirty ? 'dirty-dot' : 'clean-dot'} /></div>
      <button disabled={busy} onClick={() => void leave(() => onOpen(false))}>{text('message009')}</button>
      <button disabled={busy} onClick={() => void save()}>{text('message010')}</button>
      <button disabled={busy} onClick={() => void save(true)}>{text('message011')}</button>
      <button disabled={busy} onClick={() => void leave(onClose)}>{text('message012')}</button>
      <button className="primary-button" disabled={busy} onClick={addModule}>{text('message013')}</button>
    </header>
    <div className="workspace" inert={busy}>
      {/* 点击搜索结果时定位模块并打开属性；拖动产生的选择事件不打开浮窗。 */}
      <SearchSidebar modules={document.modules} select={id => { setSelectedId(id); setSelectedEdge(null); setEditingTarget({ kind: 'module', id }); void fitView({ nodes: [{ id }], padding: ui.canvas.searchPadding, maxZoom: 1 }); }} />
      <main className="canvas-region">
        <div className="canvas-heading"><div><h1>{text('message014')}</h1><span>{text('message015')}</span></div><span className="view-label">{text('message016')}</span></div>
        {/* 重复点击当前编辑模块关闭浮窗，点击其他模块切换编辑目标。 */}
        <ReactFlow<ContractNodeType> nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange}
          onNodeClick={(_, node) => { setSelectedId(node.id); setSelectedEdge(null); setEditingTarget(current => current?.kind === 'module' && current.id === node.id ? null : { kind: 'module', id: node.id }); }}
          onNodeDragStart={() => setEditingTarget(null)}
          onEdgeClick={(_, edge) => { setSelectedEdge(edge.id); setSelectedId(null); setEditingTarget({ kind: 'edge', id: edge.id }); }}
          onPaneClick={() => { setSelectedId(null); setSelectedEdge(null); setEditingTarget(null); }}
          onConnect={connect} isValidConnection={canConnect} connectionRadius={ui.canvas.connectionRadius}
          onConnectEnd={(_, state) => { if (!state.isValid) setNotice(text('message017')); }}
          onNodesDelete={nodes => removeModules(nodes.map(n => n.id))}
          onEdgesDelete={edges => { change(doc => ({ ...doc, connections: doc.connections.filter(c => !edges.some(e => e.id === c.id)) })); setSelectedEdge(null); }}
          onlyRenderVisibleElements onMoveEnd={onMoveEnd} fitViewOptions={fitViewOptions} minZoom={minZoom} maxZoom={ui.canvas.maxZoom} colorMode={resolved} deleteKeyCode={deleteKeys}>
          <CanvasBackground />
          <Controls showInteractive={false} fitViewOptions={fitViewOptions} />
          <MiniMap nodeColor="var(--miniNode)" maskColor="var(--miniMask)" pannable zoomable />
        </ReactFlow>
        <div className="canvas-hint">{text('message018')}</div>
      </main>
      {/* 浮窗只展示点击指定且仍被选中的对象；关闭浮窗保留画布选择。 */}
      {((editingTarget?.kind === 'module' && selected?.id === editingTarget.id) || (editingTarget?.kind === 'edge' && selectedEdge === editingTarget.id)) && <PropertyWindow key={editingTarget.id} close={() => setEditingTarget(null)}>
        {selected ? <Properties key={selected.id} module={selected} types={document.types} update={update} addPort={addPort} removePort={removePort} removeModule={() => removeModules([selected.id])} /> : selectedEdge ? <><div className="inspector-heading">{text('message019')}</div><div className="inspector-body"><p>{text('message020')}</p><details className="secondary-settings"><summary>{text('message021')}</summary><label>{text('message022')}<textarea value={document.connections.find(c => c.id === selectedEdge)?.comment ?? ''} onChange={e => change(doc => ({ ...doc, connections: doc.connections.map(c => c.id === selectedEdge ? { ...c, comment: e.target.value } : c) }))} /></label></details><button className="delete-button" onClick={() => { change(doc => ({ ...doc, connections: doc.connections.filter(c => c.id !== selectedEdge) })); setSelectedEdge(null); }}>{text('message023')}</button></div></> : null}
      </PropertyWindow>}
    </div>
    <footer className="statusbar"><span className={mismatchCount ? 'status-warning' : ''}><i />{mismatchCount ? mismatchCount + text('message024') : text('message025')}</span><span className="notice" role="status">{notice}</span><span>{document.modules.length}{text('message026')}{document.connections.length}{text('message027')}</span><span>{busy ? text('message028') : dirty ? text('message029') : path ? text('message030') : text('message031')}</span></footer>
  </div>;
}

// 统一报告桌面错误；后端记录前端来源，错误弹窗不替换当前文档。
async function reportError(error: unknown) {
  await invoke('show_error',{message:String(error)});
}
interface OpenedDocument {document: ContractDocument; path: string | null; warnings: string[]}
function Desktop() {
  const [opened,setOpened] = useState<OpenedDocument | null>(null);
  const [generation,setGeneration] = useState(0);
  const [busy,setBusy] = useState(false);
  async function open(example: boolean) {
    setBusy(true);
    try {
      const next = await invoke<OpenedDocument | null>('document_open',{example});
      if(next) {setOpened(next);setGeneration(value=>value+1);}
    } catch(e) {await reportError(e);} finally {setBusy(false);}
  }
  if(opened) return <ReactFlowProvider key={generation}><Editor initialDocument={opened.document} initialPath={opened.path} initialWarnings={opened.warnings} onOpen={example=>void open(example)} onClose={()=>setOpened(null)} externalBusy={busy}/></ReactFlowProvider>;
  return <div className="editor"><header className="app-header"><div className="brand"><span className="brand-mark">{ui.product.mark}</span>{ui.product.name}</div></header>
    <div className="workspace"><SearchSidebar modules={[]} select={()=>{}}/><main className="welcome-screen"><span className="welcome-mark">{ui.product.mark}</span><h1>{ui.product.name}</h1><p>{text('message032')}</p><div className="welcome-actions"><button className="primary-button" disabled={busy} onClick={()=>void open(false)}>{text('message033')}</button><button disabled={busy} onClick={()=>void open(true)}>{text('message034')}</button></div><p>{text('message035')}</p></main></div></div>;
}
// 配置先加载，之后挂载界面；欢迎页不会自动创建或加载示例。
export default function App() {
  return <SettingsProvider><ThemeProvider><DisplaySettingsProvider><Desktop/></DisplaySettingsProvider></ThemeProvider></SettingsProvider>;
}
