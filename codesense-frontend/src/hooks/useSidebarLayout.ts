import { useCallback, useEffect, useState, type MouseEvent as ReactMouseEvent } from "react";

const WIDTH_STORAGE_KEY = "codesense-sidebar-width";
const COLLAPSED_STORAGE_KEY = "codesense-sidebar-collapsed";
const DESKTOP_QUERY = "(min-width: 1024px)";

export const SIDEBAR_MIN_WIDTH = 220;
export const SIDEBAR_MAX_WIDTH = 480;
export const SIDEBAR_DEFAULT_WIDTH = 280;

export interface UseSidebarLayoutResult {
  /** Desktop sidebar width in pixels, clamped to [220, 480]. */
  width: number;
  /** Whether the desktop sidebar is collapsed (persisted separately from mobile drawer). */
  collapsed: boolean;
  /** True on lg+ viewports, where the sidebar is inline and resizable. */
  isDesktop: boolean;
  /** True while the resize handle is being dragged. */
  isResizing: boolean;
  /** Starts a drag-resize from the handle's mousedown event. */
  startResize: (event: ReactMouseEvent<HTMLElement>) => void;
  /** Adjusts the width by a delta (used by keyboard resizing). */
  adjustWidth: (delta: number) => void;
  collapseSidebar: () => void;
  expandSidebar: () => void;
}

function clampWidth(value: number): number {
  if (!Number.isFinite(value)) return SIDEBAR_DEFAULT_WIDTH;
  return Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, Math.round(value)));
}

function readStoredWidth(): number {
  try {
    const stored = window.localStorage.getItem(WIDTH_STORAGE_KEY);
    if (stored !== null) {
      const parsed = Number.parseInt(stored, 10);
      if (Number.isFinite(parsed)) return clampWidth(parsed);
    }
  } catch {
    // localStorage unavailable (privacy mode / sandboxed iframe).
  }
  return SIDEBAR_DEFAULT_WIDTH;
}

function readStoredCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function readIsDesktop(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.(DESKTOP_QUERY).matches === true;
}

/**
 * Owns the desktop sidebar's resizable width (persisted under
 * "codesense-sidebar-width") and collapsed state ("codesense-sidebar-collapsed").
 * While dragging, text selection is disabled on document.body and global
 * mouse listeners are removed on mouseup or unmount.
 */
export function useSidebarLayout(): UseSidebarLayoutResult {
  const [width, setWidth] = useState(readStoredWidth);
  const [collapsed, setCollapsed] = useState(readStoredCollapsed);
  const [isDesktop, setIsDesktop] = useState(readIsDesktop);
  const [isResizing, setIsResizing] = useState(false);

  useEffect(() => {
    const query = window.matchMedia?.(DESKTOP_QUERY);
    if (!query) return;
    const handleChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(WIDTH_STORAGE_KEY, String(width));
    } catch {
      // Ignore persistence failures; resizing still works for this session.
    }
  }, [width]);

  useEffect(() => {
    try {
      window.localStorage.setItem(COLLAPSED_STORAGE_KEY, collapsed ? "true" : "false");
    } catch {
      // Ignore persistence failures; collapsing still works for this session.
    }
  }, [collapsed]);

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (event: MouseEvent) => {
      // The sidebar is flush with the left edge of the viewport.
      setWidth(clampWidth(event.clientX));
    };
    const stopResizing = () => setIsResizing(false);

    const previousCursor = document.body.style.cursor;
    document.body.classList.add("select-none");
    document.body.style.cursor = "col-resize";

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", stopResizing);
    window.addEventListener("blur", stopResizing);

    return () => {
      document.body.classList.remove("select-none");
      document.body.style.cursor = previousCursor;
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", stopResizing);
      window.removeEventListener("blur", stopResizing);
    };
  }, [isResizing]);

  const startResize = useCallback((event: ReactMouseEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    setIsResizing(true);
  }, []);

  const adjustWidth = useCallback((delta: number) => {
    setWidth((current) => clampWidth(current + delta));
  }, []);

  const collapseSidebar = useCallback(() => setCollapsed(true), []);
  const expandSidebar = useCallback(() => setCollapsed(false), []);

  return {
    width,
    collapsed,
    isDesktop,
    isResizing,
    startResize,
    adjustWidth,
    collapseSidebar,
    expandSidebar,
  };
}
