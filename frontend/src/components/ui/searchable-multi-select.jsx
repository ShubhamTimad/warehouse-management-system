import { useMemo, useState } from "react";
import { Popover } from "radix-ui";
import { ChevronDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SearchableMultiSelect({ values = [], options = [], onChange, placeholder = "Select options", disabled = false, label = placeholder }) {
  const [search, setSearch] = useState("");
  const selected = new Set(values);
  const filtered = useMemo(() => options.filter(option => `${option.label} ${option.searchText || ""}`.toLowerCase().includes(search.trim().toLowerCase())), [options, search]);
  const labels = options.filter(option => selected.has(option.value)).map(option => option.label);
  return (
    <Popover.Root onOpenChange={() => setSearch("")}>
      <Popover.Trigger asChild>
        <Button type="button" variant="outline" disabled={disabled} aria-label={label} className="h-9 w-full min-w-0 justify-between font-normal">
          <span data-placeholder-hint={values.length ? undefined : "true"} className="truncate">{values.length ? (labels.length === 1 ? labels[0] : `${values.length} selected`) : placeholder}</span>
          <ChevronDown className="size-4 shrink-0 opacity-60" />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={4} className="z-[100] w-[var(--radix-popover-trigger-width)] min-w-64 rounded-md border border-border bg-popover p-2 text-popover-foreground shadow-md">
          <div className="relative mb-2"><Search className="absolute left-2 top-2.5 size-4 text-muted-foreground" /><Input aria-label={`Search ${label}`} placeholder="Search…" value={search} onChange={event => setSearch(event.target.value)} className="pl-8" /></div>
          <div className="mb-1 flex justify-between text-xs">
            <button type="button" className="rounded px-2 py-1 hover:bg-muted" onClick={() => onChange([...new Set([...values, ...filtered.map(option => option.value)])])}>Select all shown</button>
            <button type="button" className="rounded px-2 py-1 hover:bg-muted" onClick={() => onChange([])}>Clear</button>
          </div>
          <div className="max-h-60 overflow-y-auto">
            {filtered.map(option => <label key={option.value} className="flex cursor-pointer items-center gap-2 rounded px-2 py-2 text-sm hover:bg-muted"><input type="checkbox" checked={selected.has(option.value)} onChange={event => onChange(event.target.checked ? [...values, option.value] : values.filter(value => value !== option.value))} /><span>{option.label}</span></label>)}
            {!filtered.length ? <p className="px-2 py-3 text-sm text-muted-foreground">No options found.</p> : null}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
