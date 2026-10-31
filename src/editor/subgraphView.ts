// 子图内容通过内存索引读取；布局和拖动坐标独立投影，索引不写入文件。
import type { Connection, ContractDocument, Layout, Module } from './model';
import { nodeGeometry } from './nodeGeometry';
import ui from '../resources/editor-ui.json';

export interface BoundaryIds { input: string; output: string }
export type Position = Layout['position'];
// 模块、连接分别建立索引，修改布局不会触发这些索引重建。
export function indexModules(modules: Module[]) {
  const byId=new Map<string,Module>(), children=new Map<string,Module[]>();
  for(const module of modules){
    byId.set(module.id,module);
    const list=children.get(module.parentId)??[];list.push(module);children.set(module.parentId,list);
  }
  return {byId,children};
}
export function indexConnections(connections: Connection[]) {
  const scopes=new Map<string,Connection[]>();
  for(const connection of connections){const list=scopes.get(connection.scopeId)??[];list.push(connection);scopes.set(connection.scopeId,list);}
  return scopes;
}
export function indexLayout(layout: Layout[]) { return new Map(layout.map(item=>[item.moduleId,item.position])); }

// 左右虚拟模块只存在于当前层的视图中，接口身份来自封装模块自身。
export function projectModules(index: ReturnType<typeof indexModules>, scopeId: string, ids: BoundaryIds, labels: {input:string;output:string}) {
  const children=index.children.get(scopeId)??[];
  const owner=index.byId.get(scopeId);
  const boundaries=new Map<string,'input'|'output'>();
  if(!owner)return {modules:children,children,boundaries};
  const input:Module={id:ids.input,name:labels.input,comment:owner.comment,inputs:[],outputs:owner.inputs,extensions:{},parentId:scopeId,subgraph:false};
  const output:Module={id:ids.output,name:labels.output,comment:owner.comment,inputs:owner.outputs,outputs:[],extensions:{},parentId:scopeId,subgraph:false};
  boundaries.set(input.id,'input');boundaries.set(output.id,'output');
  return {modules:[input,...children,output],children,boundaries};
}
export function projectConnections(index: ReturnType<typeof indexConnections>, scopeId: string, ids: BoundaryIds) {
  const connections=index.get(scopeId)??[];
  if(!scopeId)return connections;
  return connections.map(connection=>({...connection,
    from:connection.from.moduleId===scopeId?{...connection.from,moduleId:ids.input}:connection.from,
    to:connection.to.moduleId===scopeId?{...connection.to,moduleId:ids.output}:connection.to,
  }));
}
// 每帧只访问当前层的模块；临时位移覆盖持久化坐标，支持同时拖动多个模块。
export function projectPositions(view: ReturnType<typeof projectModules>, layout: ReadonlyMap<string,Position>, pending: ReadonlyMap<string,Position>) {
  const positions=new Map<string,Position>();
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const module of view.children){
    const position=pending.get(module.id)??layout.get(module.id)!;
    positions.set(module.id,position);
    if(view.boundaries.size){const size=nodeGeometry(module);left=Math.min(left,position.x);top=Math.min(top,position.y);right=Math.max(right,position.x+size.width);bottom=Math.max(bottom,position.y+size.height);}
  }
  if(!view.children.length){left=0;top=0;right=ui.subgraph.emptyWidth;bottom=ui.subgraph.emptyHeight;}
  for(const [id,direction]of view.boundaries){
    const size=nodeGeometry(view.modules.find(module=>module.id===id)!);
    positions.set(id,{x:direction==='input'?left-ui.subgraph.interfaceGap-size.width:right+ui.subgraph.interfaceGap,y:(top+bottom-size.height)/2});
  }
  return positions;
}
// 结构修改、保存或拖动结束时一次性合并；没有位移时保持文档及布局引用。
export function applyPositions(document: ContractDocument, pending: ReadonlyMap<string,Position>): ContractDocument {
  if(!pending.size)return document;
  let changed=false;
  const layout=document.layout.map(item=>{
    const position=pending.get(item.moduleId);
    if(!position||(position.x===item.position.x&&position.y===item.position.y))return item;
    changed=true;return {...item,position};
  });
  return changed?{...document,layout}:document;
}
// 组合入口用于离线验证；运行时由 React 分别缓存各类索引和投影。
export function subgraphView(document: ContractDocument, scopeId: string, ids: BoundaryIds, labels: {input:string;output:string}) {
  const view=projectModules(indexModules(document.modules),scopeId,ids,labels);
  return {...view,connections:projectConnections(indexConnections(document.connections),scopeId,ids),positions:projectPositions(view,indexLayout(document.layout),new Map())};
}
// 导航只沿当前父链查索引，工作量与层级深度相关。
export function scopeTrail(index: ReturnType<typeof indexModules>, scopeId: string): Module[] {
  const trail:Module[]=[],seen=new Set<string>();
  for(let id=scopeId;id;){const module=index.byId.get(id);if(!module||seen.has(id))break;seen.add(id);trail.push(module);id=module.parentId;}
  return trail.reverse();
}
