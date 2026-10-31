// 验证共享几何、全图缩放和远景连线；使用现有依赖，不启动界面或服务器。
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { adoptUserNodes, getEdgePosition, ConnectionMode } from '@xyflow/system';

await build({root:fileURLToPath(new URL('../',import.meta.url)),configFile:false,
  build:{ssr:'src/editor/graphGeometry.ts',outDir:'temp/canvas-geometry-check',emptyOutDir:false}});
const {portPlacements,portHandles,detailZoom,needsCompactNode,overviewViewport}=await import('../temp/canvas-geometry-check/graphGeometry.js');
const port=id=>({id,name:id,typeId:'number',color:'',comment:'',extensions:{}});
const module={id:'adder',name:'Adder',inputs:[port('a'),port('b')],outputs:[port('sum')],comment:'',extensions:{}};
// 多 IO 布局在缩放/手动尺寸改变时均使用确定的稳定端口身份。
for(const height of [156,320]){
  const placements=portPlacements(module,height),handles=portHandles(placements,300);
  assert.deepEqual(handles.map(p=>p.id),['a','b','sum']);
  assert.ok(handles[0].y<handles[1].y);
  assert.ok(handles.every(p=>p.y>=0&&p.y+p.height<=height));
  const nodes=[{id:'a',position:{x:-100,y:-200},data:{},width:300,height,measured:{width:300,height},handles},
    {id:'b',position:{x:900,y:800},data:{},width:300,height,measured:{width:300,height},handles}];
  const lookup=new Map();adoptUserNodes(nodes,lookup,new Map());
  const edge=getEdgePosition({id:'connection',sourceNode:lookup.get('a'),targetNode:lookup.get('b'),sourceHandle:'sum',targetHandle:'a',connectionMode:ConnectionMode.Strict});
  assert.ok(edge,'视口外或无 Handle 组件的节点也必须能定位连线');
  assert.equal(edge.sourceX,nodes[0].position.x+nodes[0].width+handles.find(p=>p.id==='sum').width/2);
  assert.equal(edge.targetX,nodes[1].position.x-handles.find(p=>p.id==='a').width/2);
}
assert.ok(needsCompactNode(300,156,0.03));
assert.ok(!needsCompactNode(300,156,1));
assert.ok(needsCompactNode(1000,100,0.2),'不能仅按缩放倍率忽略实际屏幕高度');
// 显示和拖动共用同一边界，到达详细倍率才恢复交互。
const boundary=detailZoom(300,156);
assert.ok(needsCompactNode(300,156,boundary-Number.EPSILON));
assert.ok(!needsCompactNode(300,156,boundary));
// 远距离/负坐标节点必须全部包含在动态最小缩放的视口中。
const nodes=Array.from({length:1000},(_,i)=>({id:String(i),position:{x:(i%20)*700-2300,y:Math.floor(i/20)*500-1000},data:{},width:300,height:200}));
for(const [width,height]of [[1280,900],[1000,720],[640,480]]){
  const view=overviewViewport(nodes,width,height);
  assert.ok(view.zoom>0&&view.zoom<0.25,'大图不得继续受旧固定下限限制');
  for(const node of nodes){
    const x=node.position.x*view.zoom+view.x,y=node.position.y*view.zoom+view.y;
    assert.ok(x>=0&&y>=0&&x+node.width*view.zoom<=width&&y+node.height*view.zoom<=height);
  }
}
assert.ok(Number.isFinite(overviewViewport([],0,0).zoom),'空图/尚未测量时保持有效倍率');
console.log('通过：动态全貌覆盖1000节点、负坐标和窗口变化；多端口锚点、LOD和无DOM连线定位。');
