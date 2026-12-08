"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";

export type TabItem<T extends string> = {
  value: T;
  label: string;
  /** Number shown next to the label, e.g. how many rows the panel holds. */
  count?: number;
  /** Marks the tab with a dot when something inside needs the user's action. */
  attention?: boolean;
};

type Props<T extends string> = {
  /** Accessible name of the tab list. */
  label: string;
  /** Prefix for the tab and panel ids; pair it with `tabId` / `tabPanelId`. */
  idPrefix: string;
  value: T;
  tabs: TabItem<T>[];
  onChange: (value: T) => void;
};

export const tabId = (idPrefix: string, value: string) => `${idPrefix}-tab-${value}`;
export const tabPanelId = (idPrefix: string, value: string) => `${idPrefix}-panel-${value}`;

/** Switches between views of the same list. The caller renders the panel with `tabPanelId`. */
export function Tabs<T extends string>({ label, idPrefix, value, tabs, onChange }: Props<T>) {
  const list = useRef<HTMLDivElement>(null);

  // The row scrolls sideways on narrow screens: keep the selected tab in view.
  useEffect(() => {
    list.current
      ?.querySelector<HTMLButtonElement>(`#${CSS.escape(tabId(idPrefix, value))}`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [idPrefix, value]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = tabs.findIndex((tab) => tab.value === value);
    let next = current;
    if (event.key === "ArrowRight") next = (current + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (current - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    const target = tabs[next];
    if (!target) return;
    onChange(target.value);
    list.current?.querySelector<HTMLButtonElement>(`#${CSS.escape(tabId(idPrefix, target.value))}`)?.focus();
  }

  return (
    <div className="ui-tabs" role="tablist" aria-label={label} ref={list} onKeyDown={onKeyDown}>
      {tabs.map((tab) => {
        const selected = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            id={tabId(idPrefix, tab.value)}
            aria-selected={selected}
            aria-controls={tabPanelId(idPrefix, tab.value)}
            tabIndex={selected ? 0 : -1}
            className={selected ? "ui-tab active" : "ui-tab"}
            onClick={() => onChange(tab.value)}
          >
            {tab.label}
            {tab.count !== undefined && <span className="ui-tab-count">{tab.count}</span>}
            {tab.attention && <span className="ui-tab-dot" role="img" aria-label="Requiere atención" />}
          </button>
        );
      })}
    </div>
  );
}
