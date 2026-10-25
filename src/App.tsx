// 编辑器入口：协调文档编辑、画布交互与属性面板。
import { useCallback, useMemo, useState } from 'react';
import { ReactFlow, Background, Controls, MiniMap, useUpdateNodeInternals, ReactFlowProvider, type Connection as FlowConnection, type Edge, type NodeChange } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { ContractNode, type ContractNodeType } from './editor/ContractNode';
import { SearchSidebar } from './editor/SearchSidebar';
import { useReactFlow } from '@xyflow/react';
import { PropertyWindow } from './editor/PropertyWindow';
import { Properties } from './editor/Properties';
import { createModule, createPort, newId, type ContractDocument, type Module } from './editor/model';
import './theme/themes.css';
import { ThemeProvider, useTheme } from './theme/ThemeProvider';
import './App.css';
import { createExample } from './demo/adderDocument';
import { nodeGeometry } from './editor/nodeGeometry';
import { DisplaySettingsProvider } from './settings/DisplaySettings';

const nodeTypes = { contract: ContractNode };
const fitViewOptions = { padding: 0.18 };
const deleteKeys = ['Backspace', 'Delete'];

// 管理文档与选择状态，并将文档投影为画布和属性面板。
function Editor({ initialDocument }: { initialDocument: ContractDocument }) {
  const { resolved } = useTheme();
  const [document, setDocument] = useState<ContractDocument>(initialDocument);
  const [selectedId, setSelectedId] = useState<string | null>(() => null);
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
  const [notice, setNotice] = useState('拖动端口建立连接，点击模块编辑属性。');
  const [dirty, setDirty] = useState(false);
  const { fitView } = useReactFlow();
  // React Flow 的运行时测量数据必须在受控更新间保留，不写入文档布局。
  const [nodeRuntime, setNodeRuntime] = useState<Record<string, { measured?: { width: number; height: number }; dragging?: boolean; width?: number; height?: number }>>({});
  const updateNodeInternals = useUpdateNodeInternals();
  const selected = document.modules.find(m => m.id === selectedId);
  // 内容或位置变动统一标记为未保存；界面测量数据独立存储。
  const change = useCallback((transform: (doc: ContractDocument) => ContractDocument) => {
    setDocument(transform); setDirty(true);
  }, []);

  // 位移不会改变模块内容，保持 data 引用稳定，避免重绘所有模块内部组件。
  const nodeData = useMemo(() => new Map(document.modules.map(module =>
    [module.id, { module, types: document.types }]
  )), [document.modules, document.types]);
  const nodes = useMemo<ContractNodeType[]>(() => document.modules.map(module => ({
    id: module.id, type: 'contract', data: nodeData.get(module.id)!,
    position: document.layout.find(l => l.moduleId === module.id)?.position ?? { x: 0, y: 0 },
    selected: module.id === selectedId,
    ...nodeRuntime[module.id],
    width: Math.max(nodeGeometry(module).width, nodeRuntime[module.id]?.width ?? 0),
    height: Math.max(nodeGeometry(module).height, nodeRuntime[module.id]?.height ?? 0),
  })), [document.modules, nodeData, document.layout, selectedId, nodeRuntime]);
  // 从稳定端口引用生成连线；类型变化后保留连接并显示不匹配提示。
  const edges = useMemo<Edge[]>(() => document.connections.map(c => {
    const out = document.modules.find(m => m.id === c.from.moduleId)?.outputs.find(p => p.id === c.from.portId);
    const input = document.modules.find(m => m.id === c.to.moduleId)?.inputs.find(p => p.id === c.to.portId);
    const valid = !!out && !!input && out.typeId === input.typeId;
    return { id: c.id, source: c.from.moduleId, target: c.to.moduleId, sourceHandle: c.from.portId, targetHandle: c.to.portId,
      selected: selectedEdge === c.id, type: 'default', label: valid ? undefined : '类型不匹配',
      style: { stroke: valid ? 'var(--edge)' : 'var(--warning)', strokeWidth: selectedEdge === c.id ? 3 : 2 },
      labelStyle: { fill: 'var(--warning)' }, labelBgStyle: { fill: 'var(--panel)' } };
  }), [document.connections, document.modules, selectedEdge]);
  const mismatchCount = edges.filter(e => e.label).length;

  // 连接资格只取决于输出/输入端口存在且类型 ID 相同。
  function canConnect(c: FlowConnection | Edge) {
    const out = document.modules.find(m => m.id === c.source)?.outputs.find(p => p.id === c.sourceHandle);
    const input = document.modules.find(m => m.id === c.target)?.inputs.find(p => p.id === c.targetHandle);
    return !!out && !!input && out.typeId === input.typeId;
  }
  // 将合法的画布连接事件转换为文档中的连接记录。
  function connect(c: FlowConnection) {
    if (!canConnect(c) || !c.sourceHandle || !c.targetHandle) return;
    const connection = { id: newId(), from: { moduleId: c.source, portId: c.sourceHandle }, to: { moduleId: c.target, portId: c.targetHandle }, comment: '' };
    change(doc => ({ ...doc, connections: [...doc.connections, connection] }));
    setNotice('已建立连接。');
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
            next = { ...next, [c.id]: { ...old, measured: c.dimensions,
              ...(c.setAttributes === true || c.setAttributes === "width" ? { width: c.dimensions.width } : {}),
              ...(c.setAttributes === true || c.setAttributes === "height" ? { height: c.dimensions.height } : {}),
            } };
          } else if (c.type === 'position' && c.dragging !== undefined && next[c.id]?.dragging !== c.dragging) {
            next = { ...next, [c.id]: { ...next[c.id], dragging: c.dragging } };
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
    const positions = changes.filter(c => c.type === 'position' && c.position);
    if (!positions.length) return;
    change(doc => ({ ...doc, layout: doc.layout.map(l => {
      const p = positions.find(c => c.type === 'position' && c.id === l.moduleId);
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
    const module = createModule();
    change(doc => ({ ...doc, modules: [...doc.modules, module], layout: [...doc.layout, { moduleId: module.id, position: { x: 390 + (doc.modules.length - 3) * 30, y: 410 + (doc.modules.length - 3) * 30 } }] }));
    setSelectedId(module.id); setSelectedEdge(null); setNotice('已添加模块，可在浮窗中定义名称和端口。');
  }
  // 删除模块时一并移除当前文档中关联的布局和连接。
  function removeModules(ids: string[]) {
    change(doc => ({ ...doc, modules: doc.modules.filter(m => !ids.includes(m.id)), layout: doc.layout.filter(l => !ids.includes(l.moduleId)), connections: doc.connections.filter(c => !ids.includes(c.from.moduleId) && !ids.includes(c.to.moduleId)) }));
    setSelectedId(null); setNotice('已删除模块及其连接。');
  }
  // 新增端口后通知画布重新测量连接点。
  function addPort(direction: 'inputs' | 'outputs') {
    if (!selected) return;
    const port = createPort(direction === 'inputs' ? 'input' : 'output', document.types[0]?.id ?? "");
    update({ ...selected, [direction]: [...selected[direction], port] });
    requestAnimationFrame(() => updateNodeInternals(selected.id));
  }
  // 删除端口及其关联连线，并重新测量剩余连接点。
  function removePort(id: string) {
    if (!selected) return;
    change(doc => ({ ...doc, modules: doc.modules.map(m => m.id === selected.id ? { ...m, inputs: m.inputs.filter(p => p.id !== id), outputs: m.outputs.filter(p => p.id !== id) } : m), connections: doc.connections.filter(c => c.from.portId !== id && c.to.portId !== id) }));
    requestAnimationFrame(() => updateNodeInternals(selected.id));
  }
  // 页面由工具栏、模块导航、画布、属性区域和状态栏组成。
  return <div className="editor">
    <header className="app-header">
      <div className="brand"><span className="brand-mark">F</span>Feelorder</div>
      <div className="document-title">契约文档 <span className={dirty ? 'dirty-dot' : 'clean-dot'} /> <span className="draft-label">内存草稿</span></div>
      <button className="primary-button" onClick={addModule}>＋ 添加模块</button>
    </header>
    <div className="workspace">
      {/* 搜索结果定位并选中画布模块，属性浮窗始终跟随画布选择。 */}
      <SearchSidebar modules={document.modules} select={id => { setSelectedId(id); setSelectedEdge(null); void fitView({ nodes: [{ id }], padding: 0.8, maxZoom: 1 }); }} />
      <main className="canvas-region">
        <div className="canvas-heading"><div><h1>契约图</h1><span>模块接口与连接关系</span></div><span className="view-label">设计视图</span></div>
        <ReactFlow<ContractNodeType> nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange}
          onNodeClick={(_, node) => { setSelectedId(node.id); setSelectedEdge(null); }}
          onEdgeClick={(_, edge) => { setSelectedEdge(edge.id); setSelectedId(null); }}
          onPaneClick={() => { setSelectedId(null); setSelectedEdge(null); }}
          onConnect={connect} isValidConnection={canConnect}
          onConnectEnd={(_, state) => { if (!state.isValid) setNotice('连接未建立：请连接输出与输入，并确保数据类型相同。'); }}
          onNodesDelete={nodes => removeModules(nodes.map(n => n.id))}
          onEdgesDelete={edges => { change(doc => ({ ...doc, connections: doc.connections.filter(c => !edges.some(e => e.id === c.id)) })); setSelectedEdge(null); }}
          fitView fitViewOptions={fitViewOptions} minZoom={0.25} maxZoom={2} colorMode={resolved} deleteKeyCode={deleteKeys}>
          <Background gap={24} size={1} color="var(--grid)" />
          <Controls showInteractive={false} />
          <MiniMap nodeColor="var(--miniNode)" maskColor="var(--miniMask)" pannable zoomable />
        </ReactFlow>
        <div className="canvas-hint">拖动模块排列 · 从输出端口拖向输入端口 · Delete 删除</div>
      </main>
      {(selected || selectedEdge) && <PropertyWindow key={selected?.id ?? selectedEdge} close={() => { setSelectedId(null); setSelectedEdge(null); }}>
        {selected ? <Properties key={selected.id} module={selected} types={document.types} update={update} addPort={addPort} removePort={removePort} removeModule={() => removeModules([selected.id])} /> : selectedEdge ? <><div className="inspector-heading">连接属性</div><div className="inspector-body"><p>已选中一条连接</p><details className="secondary-settings"><summary>注释</summary><label>连接注释<textarea value={document.connections.find(c => c.id === selectedEdge)?.comment ?? ''} onChange={e => change(doc => ({ ...doc, connections: doc.connections.map(c => c.id === selectedEdge ? { ...c, comment: e.target.value } : c) }))} /></label></details><button className="delete-button" onClick={() => { change(doc => ({ ...doc, connections: doc.connections.filter(c => c.id !== selectedEdge) })); setSelectedEdge(null); }}>删除连接</button></div></> : null}
      </PropertyWindow>}
    </div>
    <footer className="statusbar"><span className={mismatchCount ? 'status-warning' : ''}><i />{mismatchCount ? mismatchCount + ' 条连接类型不匹配' : '类型匹配正常'}</span><span className="notice" role="status">{notice}</span><span>{document.modules.length} 模块　{document.connections.length} 连接</span><span>尚未接入文件保存</span></footer>
  </div>;
}

// Provider 为画布及端口测量钩子提供同一个 React Flow 上下文。
export default function App() {
  // 演示文档仅在组合入口注入；后续打开文件可替换此数据来源。
  const [initialDocument] = useState(createExample);
  return <ThemeProvider><DisplaySettingsProvider><ReactFlowProvider><Editor initialDocument={initialDocument} /></ReactFlowProvider></DisplaySettingsProvider></ThemeProvider>;
}
