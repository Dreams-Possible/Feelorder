import ui from '../resources/editor-ui.json';
import { text } from '../resources/messages';
// 非模态浮窗：每次挂载重新测量可用区域，位置和尺寸仅在本次打开期间有效。
import { useLayoutEffect, useRef, useState, type ReactNode, type PointerEvent } from 'react';

// 浮窗几何参数统一管理，实际尺寸始终受当前工作区约束。
const geometry = ui.propertyWindow;
type Rect = { x: number; y: number; width: number; height: number };
type Bounds = { left: number; top: number; right: number; bottom: number };
export function PropertyWindow({ children, close }: { children: ReactNode; close: () => void }) {
  const element = useRef<HTMLElement>(null);
  const bounds = useRef<Bounds>({ left: 0, top: 0, right: 0, bottom: 0 });
  const [rect, setRect] = useState<Rect | null>(null);
  const gesture = useRef<{ mode: 'move' | 'resize'; x: number; y: number; rect: Rect } | null>(null);

  // 同时限制宽高与位置，窗口缩小时也保证整个浮窗处于可见工作区。
  function constrain(value: Rect): Rect {
    const b = bounds.current;
    const availableWidth = Math.max(0, b.right - b.left);
    const availableHeight = Math.max(0, b.bottom - b.top);
    const width = Math.min(availableWidth, Math.max(Math.min(geometry.minWidth, availableWidth), value.width));
    const height = Math.min(availableHeight, Math.max(Math.min(geometry.minHeight, availableHeight), value.height));
    return { width, height, x: Math.max(b.left, Math.min(b.right - width, value.x)), y: Math.max(b.top, Math.min(b.bottom - height, value.y)) };
  }
  useLayoutEffect(() => {
    const workspace = element.current?.parentElement;
    if (!workspace) return;
    // 交集处理浏览器缩放、工作区调整和小窗口，避免沿用固定 top/max-height。
    const measure = () => {
      const box = workspace.getBoundingClientRect();
      const viewport = window.visualViewport;
      const left = Math.max(box.left, viewport?.offsetLeft ?? 0);
      const top = Math.max(box.top, viewport?.offsetTop ?? 0);
      const right = Math.min(box.right, (viewport?.offsetLeft ?? 0) + (viewport?.width ?? window.innerWidth));
      const bottom = Math.min(box.bottom, (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight));
      const gap = Math.min(geometry.gap, Math.max(0, (right - left) / 4), Math.max(0, (bottom - top) / 4));
      bounds.current = { left: left - box.left + gap, top: top - box.top + gap, right: Math.max(left, right - gap) - box.left, bottom: Math.max(top, bottom - gap) - box.top };
      gesture.current = null;
      setRect(previous => constrain(previous ?? { x: bounds.current.right - geometry.preferredWidth, y: bounds.current.top, width: geometry.preferredWidth, height: geometry.preferredHeight }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(workspace);
    window.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); window.visualViewport?.removeEventListener('resize', measure); };
  }, []);

  // 指针捕获保证拖出手柄仍可完成操作；鼠标释放后不留下持久化数据。
  function begin(event: PointerEvent<HTMLElement>, mode: 'move' | 'resize') {
    if (!rect || event.button !== 0 || (mode === 'move' && (event.target as HTMLElement).closest('button'))) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { mode, x: event.clientX, y: event.clientY, rect };
  }
  function move(event: PointerEvent<HTMLElement>) {
    const start = gesture.current;
    if (!start) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    const b = bounds.current;
    setRect(constrain(start.mode === 'move'
      ? { ...start.rect, x: start.rect.x + dx, y: start.rect.y + dy }
      : { ...start.rect, width: Math.min(start.rect.width + dx, b.right - start.rect.x), height: Math.min(start.rect.height + dy, b.bottom - start.rect.y) }));
  }
  function end(event: PointerEvent<HTMLElement>) {
    gesture.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  return <section ref={element} className="property-window" role="dialog" aria-label={text('message065')}
    style={rect ? { left: rect.x, top: rect.y, width: rect.width, height: rect.height } : { visibility: 'hidden' }}>
    <div className="property-window-title" onPointerDown={e => begin(e, 'move')} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
      <strong>{text('message065')}</strong><button aria-label={text('message066')} onClick={close}>×</button>
    </div><div className="property-window-content">{children}</div>
    <button className="property-window-resize" aria-label={text('message067')} title={text('message068')}
      onPointerDown={e => begin(e, 'resize')} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
      onKeyDown={e => {
        if (!rect || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
        e.preventDefault();
        setRect(constrain({ ...rect, width: Math.min(bounds.current.right - rect.x, rect.width + (e.key === 'ArrowRight' ? 10 : e.key === 'ArrowLeft' ? -10 : 0)), height: Math.min(bounds.current.bottom - rect.y, rect.height + (e.key === 'ArrowDown' ? 10 : e.key === 'ArrowUp' ? -10 : 0)) }));
      }}>◢</button>
  </section>;
}
