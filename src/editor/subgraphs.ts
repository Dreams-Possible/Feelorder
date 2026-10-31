// 子图是模块的封装层级；四份文件继续平铺保存，以身份引用表达任意深度。
import { createModule, newId, type Connection, type ContractDocument, type Module, type Port } from './model';

export const parentOf = (module: Module) => module.parentId;
export const scopeOf = (connection: Connection) => connection.scopeId;

// 保留模块/端口身份与扩展信息；只有封装接口需要分配新的端口身份。
function expose(port: Port): Port { return { ...port, id: newId(), extensions: { ...port.extensions } }; }
const endpointKey = (endpoint: Connection['from']) => JSON.stringify([endpoint.moduleId, endpoint.portId]);

export function wrapSelection(document: ContractDocument, ids: string[], scopeId: string, name: string) {
  const requested = new Set(ids);
  const children = document.modules.filter(module => requested.has(module.id) && parentOf(module) === scopeId);
  if (!children.length) throw new Error('没有可封装的模块');
  const chosen = new Set(children.map(module => module.id));
  const index = new Map(children.map(module => [module.id, module]));
  const positions = document.layout.filter(item => chosen.has(item.moduleId));
  const origin = positions.reduce((minimum,item)=>({x:Math.min(minimum.x,item.position.x),y:Math.min(minimum.y,item.position.y)}),{x:Infinity,y:Infinity});
  const group = { ...createModule(name), parentId: scopeId, subgraph: true };
  const inputs = new Map<string, Port>(), outputs = new Map<string, Port>();
  const bridges: Connection[] = [];
  // 内部连线移到子作用域；穿越边界的连线通过新模块接口转接。
  const connections = document.connections.map(connection => {
    if (scopeOf(connection) !== scopeId) return connection;
    const from = chosen.has(connection.from.moduleId), to = chosen.has(connection.to.moduleId);
    if (from && to) return { ...connection, scopeId: group.id };
    if (!from && to) {
      const key = endpointKey(connection.to);
      let port = inputs.get(key);
      if (!port) {
        port = expose(index.get(connection.to.moduleId)!.inputs.find(port => port.id === connection.to.portId)!);
        inputs.set(key, port); group.inputs.push(port);
        bridges.push({id:newId(), scopeId:group.id, from:{moduleId:group.id,portId:port.id}, to:{...connection.to}, comment:''});
      }
      return { ...connection, to: {moduleId:group.id,portId:port.id} };
    }
    if (from && !to) {
      const key = endpointKey(connection.from);
      let port = outputs.get(key);
      if (!port) {
        port = expose(index.get(connection.from.moduleId)!.outputs.find(port => port.id === connection.from.portId)!);
        outputs.set(key, port); group.outputs.push(port);
        bridges.push({id:newId(), scopeId:group.id, from:{...connection.from}, to:{moduleId:group.id,portId:port.id}, comment:''});
      }
      return { ...connection, from: {moduleId:group.id,portId:port.id} };
    }
    return connection;
  });
  return {group, document: {...document,
    modules: [...document.modules.map(module => chosen.has(module.id) ? {...module,parentId:group.id} : module), group],
    connections: [...connections,...bridges],
    layout: [...document.layout.map(item => chosen.has(item.moduleId) ? {...item,position:{x:item.position.x-origin.x,y:item.position.y-origin.y}} : item), {moduleId:group.id,position:origin}],
  }};
}

// 迭代遍历后代，封装深度不受 JavaScript 调用栈限制。
export function descendants(document: ContractDocument, ids: Iterable<string>): Set<string> {
  const removed = new Set(ids), children = new Map<string, string[]>();
  for (const module of document.modules) if (module.parentId) {
    const list = children.get(module.parentId) ?? []; list.push(module.id); children.set(module.parentId,list);
  }
  const queue = [...removed];
  for (let index=0;index<queue.length;index++) for (const child of children.get(queue[index]) ?? []) if (!removed.has(child)) {removed.add(child);queue.push(child);}
  return removed;
}

// 解封装以接口连线拼接原关系；多输入/多输出扇出均保持，内部子图本身不展开。
export function unwrapModule(document: ContractDocument, id: string): ContractDocument {
  const group = document.modules.find(module => module.id === id);
  if (!group?.subgraph) return document;
  const scope = parentOf(group), direct = new Set(document.modules.filter(module => parentOf(module) === id).map(module => module.id));
  const origin = document.layout.find(item => item.moduleId === id)!.position;
  const internal = document.connections.filter(connection => scopeOf(connection) === id);
  const parents = document.connections.filter(connection => scopeOf(connection) === scope);
  const relevant = [...parents,...internal];
  const routes = new Map<string, Connection[]>();
  for (const connection of relevant) if (connection.from.moduleId === id) {
    const list=routes.get(connection.from.portId)??[];list.push(connection);routes.set(connection.from.portId,list);
  }
  const lifted: Connection[] = [];
  for (const entry of relevant.filter(connection=>connection.from.moduleId!==id&&connection.to.moduleId===id)) {
    const queue = [{endpoint:entry.to,visited:new Set<string>(),comments:[entry.comment]}];
    let emitted = 0;
    for (let cursor=0;cursor<queue.length;cursor++) {
      const item=queue[cursor];
      if (item.endpoint.moduleId!==id) {
        lifted.push({...entry,id:emitted++ ? newId() : entry.id,to:{...item.endpoint},scopeId:scope,
          comment:[...new Set(item.comments.filter(Boolean))].join('\n')});
        continue;
      }
      if (item.visited.has(item.endpoint.portId)) continue;
      const visited=new Set(item.visited);visited.add(item.endpoint.portId);
      for (const route of routes.get(item.endpoint.portId)??[]) queue.push({endpoint:route.to,visited,comments:[...item.comments,route.comment]});
    }
  }
  return {...document,
    modules:document.modules.filter(module=>module.id!==id).map(module=>direct.has(module.id)?{...module,parentId:scope}:module),
    connections:[...document.connections.filter(connection=>scopeOf(connection)!==id&&connection.from.moduleId!==id&&connection.to.moduleId!==id),
      ...internal.filter(connection=>connection.from.moduleId!==id&&connection.to.moduleId!==id).map(connection=>({...connection,scopeId:scope})),...lifted],
    layout:document.layout.filter(item=>item.moduleId!==id).map(item=>direct.has(item.moduleId)?{...item,position:{x:item.position.x+origin.x,y:item.position.y+origin.y}}:item),
  };
}
