'use client';

import { useRef } from 'react';
import { CheckCheck, ChevronDown } from 'lucide-react';

export function MarkAllControl({
  showAge,
  disabled,
  onMark,
}: {
  showAge: boolean;
  disabled: boolean;
  onMark(days?: number): void;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  if (!showAge)
    return (
      <button
        className="mark-all-button"
        type="button"
        disabled={disabled}
        onClick={() => onMark()}
      >
        <CheckCheck size={16} /> Mark all as read
      </button>
    );
  return (
    <details
      className="mark-all-menu"
      ref={menu}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && menu.current?.open) {
          menu.current.open = false;
          menu.current.querySelector('summary')?.focus();
        }
      }}
    >
      <summary>
        <CheckCheck size={16} /> Mark as read <ChevronDown size={14} />
      </summary>
      <div>
        {[
          { label: 'All matching articles', days: undefined },
          { label: 'Older than 1 day', days: 1 },
          { label: 'Older than 7 days', days: 7 },
          { label: 'Older than 30 days', days: 30 },
        ].map((option) => (
          <button
            key={option.label}
            type="button"
            disabled={disabled}
            onClick={() => {
              if (menu.current) menu.current.open = false;
              onMark(option.days);
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
    </details>
  );
}
