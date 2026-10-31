// 动态缩放下限：全图边界与真实画布尺寸共同决定最远视图。
import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { useReactFlow, useStore, type Node, type OnMove } from '@xyflow/react';
import { overviewViewport } from './graphGeometry';

export function useOverviewViewport(nodes: Node[], context: string | null = null) {
  const width = useStore(state => state.width);
  const height = useStore(state => state.height);
  const { getViewport, setViewport } = useReactFlow();
  const previous = useRef<{ width: number; height: number; zoom: number; context: string | null } | null>(null);
  const overview = useMemo(() => overviewViewport(nodes, width, height), [nodes, width, height]);
  useLayoutEffect(() => {
    if (width <= 0 || height <= 0) return;
    const old = previous.current;
    const current = getViewport();
    const resized = !!old && (old.width !== width || old.height !== height);
    // 首次打开显示全貌；最远视图随窗口调整，局部查看时保留用户的平移与缩放。
    if (!old || old.context !== context || current.zoom < overview.zoom || (resized && current.zoom <= old.zoom * (1 + Number.EPSILON))) {
      void setViewport(overview);
    }
    previous.current = { width, height, zoom: overview.zoom, context };
  }, [width, height, overview, getViewport, setViewport, context]);
  // 尚未测得画布尺寸时只用数值下界，避免初始化被固定最小缩放卡住。
  const minZoom = width > 0 && height > 0 ? overview.zoom : Number.EPSILON;
  // 从局部缩到下限时统一归中；仅限制倍率会留下被鼠标锚点偏移的半张图。
  const onMoveEnd = useCallback<OnMove>((_, viewport) => {
    if (width <= 0 || height <= 0 || viewport.zoom > minZoom * (1 + Number.EPSILON * 16)) return;
    if (viewport.x !== overview.x || viewport.y !== overview.y || viewport.zoom !== overview.zoom) void setViewport(overview);
  }, [width, height, minZoom, overview, setViewport]);
  return { minZoom, onMoveEnd };
}
