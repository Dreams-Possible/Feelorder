// 低缩放时停止绘制亚像素网格，避免大面积 SVG pattern 产生密集重复图案。
import { Background, useStore } from '@xyflow/react';
import ui from '../resources/editor-ui.json';

export function CanvasBackground() {
  const visible = useStore(state => ui.canvas.gridGap * state.transform[2] >= ui.canvas.minGridScreenGap);
  return visible ? <Background gap={ui.canvas.gridGap} size={ui.canvas.gridSize} color="var(--grid)" /> : null;
}
