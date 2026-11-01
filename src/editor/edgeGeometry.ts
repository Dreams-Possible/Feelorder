// 连线几何和视口裁剪独立于 DOM；细分保留原贝塞尔曲线，避免长路径进入图形缓冲。
import type { Edge, Node } from '@xyflow/react';
import ui from '../resources/editor-ui.json';
export interface Point { x:number; y:number }
export type Curve=[Point,Point,Point,Point];
export interface Rect { left:number;top:number;right:number;bottom:number }
export interface EdgeCurve { id:string; sourceId:string; targetId:string; curve:Curve; selected:boolean; warning:boolean; interactive:boolean; label:string }
// 右出左入与现有 React Flow 默认贝塞尔一致，包括反向连接的弯曲。
export function bezierCurve(source:Point,target:Point):Curve {
  const distance=target.x-source.x;
  const offset=distance>=0?distance/2:ui.canvas.edgeBackwardControlScale*Math.sqrt(-distance);
  return [source,{x:source.x+offset,y:source.y},{x:target.x-offset,y:target.y},target];
}
// 使用模型端口几何定位，即使两端模块的 DOM 都未挂载也能绘制跨屏连线。
export function edgeCurves(nodes:Node[],edges:Edge[]):EdgeCurve[] {
  const index=new Map(nodes.map(node=>[node.id,{node,handles:new Map(node.handles?.map(handle=>[handle.type+':'+handle.id,handle]))}]));
  return edges.flatMap(edge=>{
    const source=index.get(edge.source),target=index.get(edge.target);
    const out=source?.handles.get('source:'+edge.sourceHandle),input=target?.handles.get('target:'+edge.targetHandle);
    if(!source||!target||!out||!input)return [];
    const start={x:source.node.position.x+out.x+(out.width??ui.port.size),y:source.node.position.y+out.y+(out.height??ui.port.size)/2};
    const end={x:target.node.position.x+input.x,y:target.node.position.y+input.y+(input.height??ui.port.size)/2};
    return [{id:edge.id,sourceId:edge.source,targetId:edge.target,curve:bezierCurve(start,end),selected:!!edge.selected,warning:!!edge.label,interactive:!edge.hidden,label:typeof edge.label==='string'?edge.label:''}];
  });
}
const middle=(a:Point,b:Point):Point=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
// de Casteljau 精确细分，左右段保留连续性和方向。
export function splitCurve(c:Curve):[Curve,Curve] {
  const a=middle(c[0],c[1]),b=middle(c[1],c[2]),d=middle(c[2],c[3]);
  const e=middle(a,b),f=middle(b,d),g=middle(e,f);
  return [[c[0],a,e,g],[g,f,d,c[3]]];
}
// 屏幕坐标下按控制点凸包排除不可见区间，只提交窗口附近的子曲线。
export function clipCurve(curve:Curve,rect:Rect):Curve[] {
  const result:Curve[]=[],stack=[{curve,depth:0}];
  while(stack.length){
    const item=stack.pop()!,c=item.curve;
    const left=Math.min(...c.map(p=>p.x)),right=Math.max(...c.map(p=>p.x));
    const top=Math.min(...c.map(p=>p.y)),bottom=Math.max(...c.map(p=>p.y));
    if(right<rect.left||left>rect.right||bottom<rect.top||top>rect.bottom)continue;
    const contained=left>=rect.left&&right<=rect.right&&top>=rect.top&&bottom<=rect.bottom;
    if(contained||item.depth>=ui.canvas.edgeClipMaxDepth||Math.max(right-left,bottom-top)<=ui.canvas.edgeClipTolerance){result.push(c);continue;}
    const [a,b]=splitCurve(c);stack.push({curve:b,depth:item.depth+1},{curve:a,depth:item.depth+1});
  }
  return result;
}
export function curvePath(parts:Curve[]):string {
  let path='',last:Point|undefined;
  for(const c of parts){
    if(!last||last.x!==c[0].x||last.y!==c[0].y)path+=`M${c[0].x},${c[0].y}`;
    path+=`C${c[1].x},${c[1].y} ${c[2].x},${c[2].y} ${c[3].x},${c[3].y}`;last=c[3];
  }
  return path;
}
// 可选资格只看模块外框和真实视口的正面积交集；不使用连线裁剪余量。
// 模型几何与节点显示共用，部分进入画布即可通过，不依赖端口是否露出。
export function visibleNodeIds(nodes:ReadonlyArray<Node>,transform:readonly number[],width:number,height:number):Set<string> {
  const ids=new Set<string>();
  if(width<=0||height<=0)return ids;
  for(const node of nodes){
    if(node.hidden)continue;
    const left=node.position.x*transform[2]+transform[0],top=node.position.y*transform[2]+transform[1];
    const w=(node.measured?.width??node.width??0)*transform[2],h=(node.measured?.height??node.height??0)*transform[2];
    if(w>0&&h>0&&left<width&&left+w>0&&top<height&&top+h>0)ids.add(node.id);
  }
  return ids;
}
// 只在视口变化时转换并裁剪；不改变文档里的端点、布局和连接关系。
export function visibleCurves(curves:EdgeCurve[],transform:readonly number[],width:number,height:number,visibleNodes:ReadonlySet<string>) {
  if(width<=0||height<=0)return [];
  const padding=ui.canvas.edgeClipPadding,rect={left:-padding,top:-padding,right:width+padding,bottom:height+padding};
  return curves.flatMap(edge=>{
    const curve=edge.curve.map(p=>({x:p.x*transform[2]+transform[0],y:p.y*transform[2]+transform[1]})) as Curve;
    const parts=clipCurve(curve,rect);if(!parts.length)return [];
    const center={x:(curve[0].x+3*curve[1].x+3*curve[2].x+curve[3].x)/8,y:(curve[0].y+3*curve[1].y+3*curve[2].y+curve[3].y)/8};
    return [{...edge,interactive:edge.interactive&&(visibleNodes.has(edge.sourceId)||visibleNodes.has(edge.targetId)),path:curvePath(parts),center}];
  });
}

// 描边预算按视觉样式分组：普通、警告、选中普通、选中警告；选中曲线最后绘制。
// 合并各自以 M 开始的路径，不连接不同边；输入只接受已完成视口裁剪的路径。
export function edgeStrokeBatches(edges:ReadonlyArray<{path:string;warning:boolean;selected:boolean}>) {
  const groups:Array<{path:string;warning:boolean;selected:boolean}|undefined>=[];
  for(const edge of edges){
    const key=(edge.selected?2:0)+(edge.warning?1:0);
    const group=groups[key];
    if(group)group.path+=edge.path;
    else groups[key]={path:edge.path,warning:edge.warning,selected:edge.selected};
  }
  return groups.filter((group):group is NonNullable<typeof group>=>!!group);
}
