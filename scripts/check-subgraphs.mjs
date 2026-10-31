// 验证封装跨界连线、递归层级、解封装与界面投影，无需启动应用。
import assert from 'node:assert/strict';
import {build} from 'vite';
import {writeFile} from 'node:fs/promises';
for(const name of ['subgraphs','subgraphView']) await build({configFile:false,build:{ssr:'src/editor/'+name+'.ts',outDir:'temp/subgraph-check',emptyOutDir:false}});
const {wrapSelection,unwrapModule,descendants}=await import('../temp/subgraph-check/subgraphs.js');
const {subgraphView,scopeTrail,indexModules,indexConnections,indexLayout,projectModules,projectConnections,projectPositions,applyPositions}=await import('../temp/subgraph-check/subgraphView.js');
const port=id=>({id,name:id,typeId:'number',color:'',comment:'',extensions:{}});
const module=id=>({id,name:id,parentId:'',subgraph:false,inputs:[port('in')],outputs:[port('out')],comment:'',extensions:{}});
const edge=(id,from,to)=>({id,scopeId:'',from:{moduleId:from,portId:'out'},to:{moduleId:to,portId:'in'},comment:id});
const original={modules:['source','a','b','sink'].map(module),connections:[edge('enter','source','a'),edge('inside','a','b'),edge('leave','b','sink')],layout:['source','a','b','sink'].map((moduleId,i)=>({moduleId,position:{x:i*400,y:40}})),types:[{id:'number',name:'number',color:'',extensions:{}}]};
const first=wrapSelection(original,['a','b'],'','group');
assert.equal(first.group.inputs.length,1);assert.equal(first.group.outputs.length,1);
assert.equal(first.document.connections.length,5);
const view=subgraphView(first.document,first.group.id,{input:'virtual-input',output:'virtual-output'},{input:'Inputs',output:'Outputs'});
assert.equal(view.modules.length,4);assert.equal(view.connections.length,3);
assert.ok(view.connections.some(edge=>edge.from.moduleId==='virtual-input'));
assert.ok(view.connections.some(edge=>edge.to.moduleId==='virtual-output'));
const nested=wrapSelection(first.document,['a'],first.group.id,'nested');
assert.equal(scopeTrail(indexModules(nested.document.modules),nested.group.id).length,2);
assert.equal(descendants(nested.document,[first.group.id]).size,4);
await writeFile('temp/subgraph-check/nested.json',JSON.stringify(nested.document));
const restored=unwrapModule(unwrapModule(nested.document,nested.group.id),first.group.id);
assert.deepEqual(restored.layout,original.layout);
assert.deepEqual(restored.modules,original.modules);
const topology=doc=>doc.connections.map(edge=>JSON.stringify([edge.from,edge.to,edge.comment])).sort();
assert.deepEqual(topology(restored),topology(original));
// 平铺身份引用可表达深层层级，导航和删除遍历不递归调用自身。
const deep={...original,connections:[],modules:[],layout:[]};
for(let i=0;i<2000;i++){deep.modules.push({...module(String(i)),subgraph:true,parentId:i?String(i-1):''});deep.layout.push({moduleId:String(i),position:{x:0,y:0}});}
assert.equal(scopeTrail(indexModules(deep.modules),'1999').length,2000);assert.equal(descendants(deep,['0']).size,2000);
console.log('子图封装、连线转接、递归导航、解封装与 2000 层遍历通过');

// 一个内部输出可以扇出到多个外部目标；解封装后各条关系仍完整。
const fanout={...original,connections:[...original.connections,edge('fan','b','source')]};
const fan=wrapSelection(fanout,['a','b'],'','fan');
assert.equal(fan.group.outputs.length,1);
assert.deepEqual(topology(unwrapModule(fan.document,fan.group.id)),topology(fanout));
// 封装接口可在子图中直接转接，不要求中间存在真实模块。
const group={...module('group'),subgraph:true};
const passthrough={...original,modules:[module('source'),group,module('sink')],layout:['source','group','sink'].map(moduleId=>({moduleId,position:{x:0,y:0}})),connections:[edge('in','source','group'),{id:'pass',scopeId:'group',from:{moduleId:'group',portId:'in'},to:{moduleId:'group',portId:'out'},comment:''},edge('out','group','sink')]};
const unfolded=unwrapModule(passthrough,'group');
assert.equal(unfolded.connections.length,1);assert.equal(unfolded.connections[0].from.moduleId,'source');assert.equal(unfolded.connections[0].to.moduleId,'sink');
console.log('扇出与接口直接转接验证通过');
// 大文档的小子图拖动只读取当前层布局；索引建立后禁止再次遍历全局数组。
const large={modules:[{...module('container'),subgraph:true}],connections:[],layout:[{moduleId:'container',position:{x:0,y:0}}],types:original.types};
for(let i=0;i<100000;i++){
  const id='item-'+i;
  large.modules.push({...module(id),parentId:i<20?'container':''});
  large.layout.push({moduleId:id,position:{x:i*10,y:0}});
}
const moduleIndex=indexModules(large.modules),connectionIndex=indexConnections(large.connections),layoutIndex=indexLayout(large.layout);
const ids={input:'virtual-in',output:'virtual-out'};
const content=projectModules(moduleIndex,'container',ids,{input:'Inputs',output:'Outputs'});
const links=projectConnections(connectionIndex,'container',ids);
let reads=0;
const counted={get(id){reads++;return layoutIndex.get(id);}};
const pending=new Map([['item-0',{x:123,y:456}],['item-1',{x:789,y:100}]]);
for(let frame=0;frame<60;frame++){
 const positions=projectPositions(content,counted,pending);
 assert.equal(positions.size,22);assert.deepEqual(positions.get('item-0'),pending.get('item-0'));
}
assert.equal(reads,60*18,'每帧只允许读取当前层未拖动的18个模块坐标');
assert.equal(content.modules.length,22);assert.equal(links.length,0);
const merged=applyPositions(large,pending);
assert.equal(merged.modules,large.modules);assert.equal(merged.connections,large.connections);
assert.equal(merged.layout[30],large.layout[30],'其他层布局条目保持原引用');
assert.deepEqual(merged.layout[1].position,pending.get('item-0'));
assert.equal(applyPositions(merged,pending),merged,'坐标相同时不重复建立布局数组');
console.log('10万模块/20个当前层模块：60帧仅读取1080个布局坐标，批量提交保持其他内容引用');
