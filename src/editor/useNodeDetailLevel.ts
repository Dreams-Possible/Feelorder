// 将连续缩放归并为节点详细程度区间，仅跨越阈值时更新节点交互属性。
import { useCallback, useMemo } from 'react';
import { useStore, type ReactFlowState } from '@xyflow/react';
import { detailZoom } from './graphGeometry';

export function useNodeDetailLevel(definitions: ReadonlyMap<string, { width: number; height: number }>) {
  const thresholds = useMemo(() => [...new Set([...definitions.values()].map(node => detailZoom(node.width, node.height)))].sort((a, b) => a - b), [definitions]);
  const level = useStore(useCallback((state: ReactFlowState) => {
    // 返回区间编号而非原始 zoom，避免每个滚轮刻度都重新投影整张图。
    let low = 0, high = thresholds.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (thresholds[middle] <= state.transform[2]) low = middle + 1;
      else high = middle;
    }
    return low;
  }, [thresholds]));
  return thresholds[level - 1] ?? 0;
}
