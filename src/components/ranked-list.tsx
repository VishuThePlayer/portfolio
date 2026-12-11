export type RankedItem = {
  key: string;
  label: string;
  /** Shown small and grey after the label, e.g. a path or a country code. */
  detail?: string;
  value: number;
};

type RankedListProps = {
  items: RankedItem[];
  /** What to say when there is nothing to list. */
  empty: string;
  /** Adds each item's share of the total after its number. */
  showShare?: boolean;
  /** Told which item the pointer is on (or null), so something beside the list can follow along. */
  onHighlight?: (key: string | null) => void;
};

// A ranked list, most first, each with a bar sized against the largest.
export function RankedList({ items, empty, showShare = false, onHighlight }: RankedListProps) {
  if (items.length === 0) {
    return <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">{empty}</p>;
  }

  const largest = Math.max(...items.map((item) => item.value));
  const total = items.reduce((sum, item) => sum + item.value, 0);

  return (
    <ol className="space-y-3" onMouseLeave={onHighlight && (() => onHighlight(null))}>
      {items.map((item) => (
        <li key={item.key} className="group" onMouseEnter={onHighlight && (() => onHighlight(item.key))}>
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <span className="truncate">
              {item.label}
              {item.detail && <span className="ml-2 font-mono text-xs text-muted">{item.detail}</span>}
            </span>
            <span className="shrink-0 font-mono text-foreground">
              {item.value.toLocaleString("en-GB")}
              {showShare && <span className="ml-2 inline-block w-9 text-right text-xs text-muted">{Math.round((item.value / total) * 100)}%</span>}
            </span>
          </div>
          <div className="mt-1.5 h-1 rounded-full bg-subtle">
            <div
              className={`h-full rounded-full bg-accent transition-opacity ${onHighlight ? "opacity-70 group-hover:opacity-100" : ""}`}
              style={{ width: `${(item.value / largest) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}
