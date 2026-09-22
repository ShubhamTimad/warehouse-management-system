"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

function Table({ className, containerClassName, ...props }) {
  return (
    <div
      data-slot="table-container"
      className={cn(
        "app-table-wrap relative w-full overflow-x-auto overflow-y-visible rounded-xl border border-slate-200/90 bg-white shadow-xs dark:bg-slate-900 dark:border-slate-800",
        containerClassName,
      )}
    >
      <table
        data-slot="table"
        className={cn("w-full min-w-full caption-bottom text-sm border-collapse", className)}
        {...props}
      />
    </div>
  );
}

function TableHeader({ className, ...props }) {
  return (
    <thead
      data-slot="table-header"
      className={cn(
        "border-b border-slate-200/80 bg-slate-50/90 dark:bg-slate-800/90 dark:border-slate-700",
        className,
      )}
      {...props}
    />
  );
}

function TableBody({ className, ...props }) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("divide-y divide-slate-100 dark:divide-slate-800/80 [&_tr:last-child]:border-0", className)}
      {...props}
    />
  );
}

function TableFooter({ className, ...props }) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t border-slate-200 bg-slate-50/50 font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-300 [&>tr]:last:border-b-0",
        className,
      )}
      {...props}
    />
  );
}

function TableRow({ className, ...props }) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b border-slate-100/90 transition-colors hover:bg-blue-50/50 has-aria-expanded:bg-blue-50/60 data-[state=selected]:bg-blue-50/70 dark:border-slate-800/80 dark:hover:bg-blue-950/30",
        className,
      )}
      {...props}
    />
  );
}

function TableHead({
  className,
  resizable = true,
  minResizeWidth = 50,
  children,
  style,
  ...props
}) {
  const thRef = React.useRef(null);
  const [width, setWidth] = React.useState(null);
  const [isResizing, setIsResizing] = React.useState(false);

  const handleMouseDown = (e) => {
    e.preventDefault();
    e.stopPropagation();

    const th = thRef.current;
    if (!th) return;

    const startX = e.clientX;
    const startWidth = th.getBoundingClientRect().width;
    const table = th.closest("table");
    const initialTableWidth = table ? table.getBoundingClientRect().width : 0;

    setIsResizing(true);
    const prevUserSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";

    const onMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const newWidth = Math.max(minResizeWidth, Math.round(startWidth + deltaX));
      setWidth(newWidth);
      if (table && initialTableWidth) {
        const diff = newWidth - startWidth;
        table.style.minWidth = `${Math.max(initialTableWidth + diff, 600)}px`;
      }
    };

    const onMouseUp = () => {
      setIsResizing(false);
      document.body.style.userSelect = prevUserSelect;
      document.body.style.cursor = prevCursor;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  const handleDoubleClick = (e) => {
    e.stopPropagation();
    setWidth(null);
  };

  return (
    <th
      ref={thRef}
      data-slot="table-head"
      style={{
        ...(width
          ? {
              width: `${width}px`,
              minWidth: `${width}px`,
              maxWidth: `${width}px`,
            }
          : {}),
        ...style,
      }}
      className={cn(
        "group/th relative h-11 px-5 py-3.5 text-left align-middle text-xs font-bold tracking-wider uppercase whitespace-nowrap text-slate-600 dark:text-slate-300 select-none [&:has([role=checkbox])]:pr-0",
        isResizing && "bg-blue-50/60 dark:bg-blue-950/40",
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          "flex items-center gap-1 overflow-hidden text-ellipsis w-full",
          className && (className.includes("text-right") || className.includes("!text-right"))
            ? "justify-end text-right"
            : className && (className.includes("text-center") || className.includes("!text-center"))
            ? "justify-center text-center"
            : "justify-start text-left"
        )}
      >
        {children}
      </div>
      {resizable !== false ? (
        <div
          onMouseDown={handleMouseDown}
          onDoubleClick={handleDoubleClick}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "absolute top-0 right-0 bottom-0 w-3 cursor-col-resize select-none touch-none z-20 flex items-center justify-center transition-colors",
            "after:content-[''] after:w-[2px] after:h-4 after:rounded-full after:bg-transparent hover:after:bg-blue-500/70 hover:after:h-full after:transition-all",
            isResizing && "after:bg-blue-600 after:h-full after:w-[2px]",
          )}
          title="Drag to resize column (double-click to reset)"
        />
      ) : null}
    </th>
  );
}

function TableCell({ className, ...props }) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "px-5 py-3.5 align-middle text-sm font-normal text-slate-700 dark:text-slate-300 whitespace-nowrap [&:has([role=checkbox])]:pr-0",
        className,
      )}
      {...props}
    />
  );
}

function TableCaption({ className, ...props }) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-slate-500 dark:text-slate-400", className)}
      {...props}
    />
  );
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
};

