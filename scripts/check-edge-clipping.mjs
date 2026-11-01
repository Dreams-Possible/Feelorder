// 验证曲线级裁剪保留跨屏连接，剔除矩形粗判中的假阳性，并限制提交给绘制器的坐标范围。
import assert from 'node:assert/strict';
import {build} from 'vite';
import {getBezierPath,Position} from '@xyflow/react';
await build({configFile:false,build:{ssr:'src/editor/edgeGeometry.ts',outDir:'temp/edge-geometry-check',emptyOutDir:false}});
const {bezierCurve,clipCurve,splitCurve,visibleCurves,edgeStrokeBatches,visibleNodeIds}=await import('../temp/edge-geometry-check/edgeGeometry.js');
const rect={left:0,top:0,right:1000,bottom:500};
const line=bezierCurve({x:-10000,y:100},{x:20000,y:100});
const pieces=clipCurve(line,rect);
assert.ok(pieces.length>0,'两端都在屏幕外但穿过窗口的连线必须保留');
assert.ok(pieces.flat().every(p=>p.x>=-0.25&&p.x<=1000.25&&p.y===100),'提交的长线片段不得保留巨幅坐标');
const outside=[{x:-100,y:0},{x:500,y:-300},{x:1300,y:-300},{x:1300,y:600}];
assert.equal(clipCurve(outside,rect).length,0,'端点包围矩形覆盖窗口，但曲线绕过窗口时不应绘制');
// 精确细分前后，任意取样点位置一致，防止裁剪改变连线形状。
function point(c,t){const u=1-t;return {x:u*u*u*c[0].x+3*u*u*t*c[1].x+3*u*t*t*c[2].x+t*t*t*c[3].x,y:u*u*u*c[0].y+3*u*u*t*c[1].y+3*u*t*t*c[2].y+t*t*t*c[3].y};}
for(const [source,target]of [[{x:100,y:40},{x:900,y:300}],[{x:600,y:0},{x:100,y:500}]]){
 const curve=bezierCurve(source,target),[left,right]=splitCurve(curve);
 const [reference]=getBezierPath({sourceX:source.x,sourceY:source.y,targetX:target.x,targetY:target.y,sourcePosition:Position.Right,targetPosition:Position.Left});
 const numbers=reference.match(/-?\d*\.?\d+(?:e[+-]?\d+)?/gi).map(Number);
 assert.deepEqual(curve.flatMap(p=>[p.x,p.y]),numbers,'与既有 React Flow 连线几何一致');
 for(let i=0;i<=100;i++){const t=i/100,a=point(curve,t),b=t<=0.5?point(left,t*2):point(right,t*2-1);assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1e-8);}
}
const rendered=visibleCurves([{id:'line',sourceId:'from',targetId:'to',curve:line,selected:false,warning:false,interactive:true,label:''},{id:'outside',sourceId:'from',targetId:'to',curve:outside,selected:false,warning:false,interactive:true,label:''}],[0,0,1],1000,500,new Set(['from']));
assert.equal(rendered.length,1);assert.equal(rendered[0].id,'line');
assert.equal(visibleCurves([], [0,0,1],0,500,new Set()).length,0);
console.log('跨屏曲线保留、不可见曲线剔除、有限坐标范围、反向连接与精确细分验证通过');

// 大量可见连线的描边任务保持固定上限，避免重回逐边生成原生栅格资源的方式。
const many=Array.from({length:10000},(_,i)=>({path:`M${i},0C1,0 2,1 3,1`,selected:i%2===0,warning:i%3===0}));
const batches=edgeStrokeBatches(many);
assert.equal(batches.length,4,'一万条线最多产生四次描边');
assert.deepEqual(batches.map(({warning,selected})=>[warning,selected]),[[false,false],[true,false],[false,true],[true,true]],'选中连线在最后绘制');
for(const batch of batches){
  const expected=many.filter(edge=>edge.selected===batch.selected&&edge.warning===batch.warning);
  assert.equal((batch.path.match(/M/g)??[]).length,expected.length,'每条边必须保留独立起点');
  assert.equal(batch.path,expected.map(edge=>edge.path).join(''),'每条可见曲线都保留在对应样式中');
}
assert.deepEqual(edgeStrokeBatches([]),[]);
assert.equal(edgeStrokeBatches(rendered).length,1,'实际裁剪结果可直接合批');
console.log('一万条连线的固定描边预算、独立起点、样式归组和选中层级验证通过');

// 模块可见性用正面积相交，覆盖部分露出、恰好贴边、隐藏及平移缩放。
const node=(id,x,y,width=100,height=100)=>({id,position:{x,y},width,height,data:{}});
const nodes=[node('inside',10,10),node('partial',-99,0),node('touch',-100,0),node('below',20,500),node('far',1500,20),{...node('hidden',10,10),hidden:true}];
assert.deepEqual([...visibleNodeIds(nodes,[0,0,1],1000,500)],['inside','partial']);
assert.deepEqual([...visibleNodeIds([node('moved',1500,20)],[-1000,0,1],1000,500)],['moved']);
assert.deepEqual([...visibleNodeIds([node('scaled',1500,20)],[0,0,0.5],1000,500)],['scaled']);
assert.equal(visibleNodeIds(nodes,[0,0,1],0,500).size,0);
const across={id:'cross',sourceId:'from',targetId:'to',curve:line,selected:true,warning:false,interactive:true,label:''};
assert.equal(visibleCurves([across],[0,0,1],1000,500,new Set()).length,1,'两端屏外仍绘制穿过画面的线');
assert.equal(visibleCurves([across],[0,0,1],1000,500,new Set())[0].interactive,false,'已选中也不能绕过端点可见性');
for(const id of ['from','to'])assert.equal(visibleCurves([across],[0,0,1],1000,500,new Set([id]))[0].interactive,true,'任一端点模块可见即可通过');
console.log('端点部分可见、屏幕边缘、平移缩放及屏外跨屏连线交互限制验证通过');
