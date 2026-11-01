// 连线统一在视口大小的位图绘制，详细连线的命中路径共享一个有界 SVG。
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ViewportPortal, useStore, type Edge, type Node } from '@xyflow/react';
import { edgeCurves, visibleCurves, edgeStrokeBatches, visibleNodeIds } from './edgeGeometry';
import { text } from '../resources/messages';
import ui from '../resources/editor-ui.json';

export const EdgeLayer=memo(function EdgeLayer({nodes,edges,theme,select,clearSelection}:{nodes:Node[];edges:Edge[];theme:string;select:(id:string)=>void;clearSelection:()=>void}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const [focusedId,setFocusedId]=useState<string|null>(null);
  const transform=useStore(state=>state.transform);
  const width=useStore(state=>state.width),height=useStore(state=>state.height);
  const geometry=useMemo(()=>edgeCurves(nodes,edges),[nodes,edges]);
  const visibleNodes=useMemo(()=>visibleNodeIds(nodes,transform,width,height),[nodes,transform,width,height]);
  const visible=useMemo(()=>visibleCurves(geometry,transform,width,height,visibleNodes),[geometry,transform,width,height,visibleNodes]);
  const interactive=useMemo(()=>visible.filter(edge=>edge.interactive),[visible]);
  // 平移后两端均离开视口时清除选择和属性窗，避免键盘继续操作屏外连接。
  useEffect(()=>{
    if(width>0&&height>0&&edges.some(edge=>edge.selected&&!visibleNodes.has(edge.source)&&!visibleNodes.has(edge.target)))clearSelection();
  },[edges,visibleNodes,width,height,clearSelection]);
  const batches=useMemo(()=>edgeStrokeBatches(visible),[visible]);
  useEffect(()=>{
    const draw=()=>{
      const element=canvas.current;if(!element)return;
      const ratio=Math.min(window.devicePixelRatio||1,ui.canvas.maxEdgePixelRatio);
      const pixelWidth=Math.ceil(width*ratio),pixelHeight=Math.ceil(height*ratio);
      if(element.width!==pixelWidth)element.width=pixelWidth;
      if(element.height!==pixelHeight)element.height=pixelHeight;
      const context=element.getContext('2d');if(!context)return;
      context.resetTransform();context.clearRect(0,0,element.width,element.height);
      const colors=getComputedStyle(element),normal=colors.getPropertyValue('--edge').trim(),warning=colors.getPropertyValue('--warning').trim();
      context.setTransform(ratio,0,0,ratio,0,0);
      // 每帧最多四次描边，限制逐条长曲线产生的原生栅格资源；命中路径继续独立。
      for(const batch of batches){
        context.lineWidth=(batch.selected?ui.canvas.selectedEdgeStrokeWidth:ui.canvas.edgeStrokeWidth)*transform[2];
        context.strokeStyle=batch.warning?warning:normal;
        context.stroke(new Path2D(batch.path));
      }
    };
    let frame=requestAnimationFrame(draw);
    // 跨显示器 DPI 变化时重建适当大小的缓冲，清理后不留下绘制循环。
    const resize=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);};
    window.addEventListener('resize',resize);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',resize);};
  },[batches,transform,width,height,theme]);
  if(!visible.length)return null;
  // 抵消父视口变换，使绘制和命中区域始终处于窗口像素范围；层级低于模块。
  return <ViewportPortal><div className="edge-layer" style={{width,height,transform:`translate(${-transform[0]/transform[2]}px,${-transform[1]/transform[2]}px) scale(${1/transform[2]})`}}>
    <canvas className="overview-edges" ref={canvas} aria-hidden="true" style={{width,height}}/>
    <svg className="edge-hit-layer" width={width} height={height}>
      {interactive.map(edge=><g key={edge.id}>
        <path className="edge-hit-path" data-edge-id={edge.id} d={edge.path} strokeWidth={ui.canvas.edgeHitWidth}
          role="button" tabIndex={0} aria-label={text('connectionHitLabel').replace('{id}',edge.id)}
          onFocus={()=>setFocusedId(edge.id)} onBlur={()=>setFocusedId(null)}
          onContextMenu={event=>{event.preventDefault();event.stopPropagation();event.currentTarget.focus({preventScroll:true});select(edge.id);}}
          onKeyDown={event=>{if(event.key==='ContextMenu'||(event.shiftKey&&event.key==='F10')){event.preventDefault();event.stopPropagation();select(edge.id);}}}/>
        {/* 焦点提示和透明热区分开，避免将整条宽热区或浏览器默认轮廓画出来。 */}
        {focusedId===edge.id&&<path className="edge-focus-path" d={edge.path} strokeWidth={ui.canvas.selectedEdgeStrokeWidth} aria-hidden="true"/>}
        {edge.warning&&edge.center.x>=0&&edge.center.x<=width&&edge.center.y>=0&&edge.center.y<=height&&<text x={edge.center.x} y={edge.center.y} textAnchor="middle" fill="var(--warning)" fontSize={ui.canvas.edgeLabelSize}>{edge.label}</text>}
      </g>)}
    </svg>
  </div></ViewportPortal>;
});
