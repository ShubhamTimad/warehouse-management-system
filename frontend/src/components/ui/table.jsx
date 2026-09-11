"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

function Table({ className, containerClassName, ...props }) {
  return (
    <div
      data-slot="table-container"
      className={cn(
        "app-table-wrap relative w-full overflow-x-auto overflow-y-visible",
        containerClassName,
      )}
    >
      <table
        data-slot="table"
        className={cn("w-full min-w-full caption-bottom text-sm", className)}
        {...props}
      />
    </div>
  );
}

function TableHeader({ className, ...props }) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b", className)}
      {...props}
    />
  );
}

function TableBody({ className, ...props }) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  );
}

function TableFooter({ className, ...props }) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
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
        "border-b border-border/60 transition-colors hover:bg-muted/40 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted/60",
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
        "group/th relative h-11 px-4 text-left align-middle text-[13px] font-bold tracking-wide whitespace-nowrap text-foreground select-none [&:has([role=checkbox])]:pr-0",
        isResizing && "bg-muted/60",
        className,
      )}
      {...props}
    >
      <div className="flex items-center justify-between gap-1 overflow-hidden text-ellipsis">
        {children}
      </div>
      {resizable !== false ? (
        <div
          onMouseDown={handleMouseDown}
          onDoubleClick={handleDoubleClick}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "absolute top-0 right-0 bottom-0 w-3 cursor-col-resize select-none touch-none z-20 flex items-center justify-center transition-colors",
            "after:content-[''] after:w-[2px] after:h-4 after:rounded-full after:bg-transparent hover:after:bg-primary/70 hover:after:h-full after:transition-all",
            isResizing && "after:bg-primary after:h-full after:w-[2px]",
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
        "h-[var(--app-table-row-height)] px-4 py-0 align-middle text-sm font-normal text-foreground whitespace-nowrap [&:has([role=checkbox])]:pr-0",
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
      className={cn("mt-4 text-sm text-muted-foreground", className)}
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
