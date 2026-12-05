import { useRef } from "react";
import { TABS, tabBadge, type AudienceUi, type Tab } from "../../state/audienceUi";
import type { IconName } from "../../theme/icons";
import { Icon } from "../ui";

const ICON: Record<Tab, IconName> = { qa: "chat", poll: "poll", ai: "sparkle" };

export const tabId = (t: Tab) => `aud-tab-${t}`;
export const panelId = (t: Tab) => `aud-panel-${t}`;

/**
 * A proper tablist: one tab stop, arrow keys (and Home/End) move between
 * tabs, and selecting follows focus, as the WAI-ARIA tabs pattern allows when
 * switching is instant.
 */
export function TabBar({ ui, onSelect }: { ui: AudienceUi; onSelect: (t: Tab) => void }) {
  const refs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const last = TABS.length - 1;
    const next =
      e.key === "ArrowRight" ? (i === last ? 0 : i + 1)
      : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : undefined;
    if (next === undefined) return;
    e.preventDefault();
    const t = TABS[next].id;
    onSelect(t);
    refs.current[t]?.focus();
  };

  return (
    <nav className="aud-tabs" aria-label="Sections">
      <div role="tablist" aria-label="Sections" className="aud-tablist">
        {TABS.map((t, i) => {
          const on = ui.tab === t.id;
          const badge = tabBadge(ui, t.id);
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el;
              }}
              id={tabId(t.id)}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls={panelId(t.id)}
              tabIndex={on ? 0 : -1}
              className={`aud-tab${on ? " is-on" : ""}`}
              onClick={() => onSelect(t.id)}
              onKeyDown={(e) => onKey(e, i)}
            >
              <Icon name={ICON[t.id]} size={20} />
              {t.label}
              {badge && (
                <span className="aud-badge" key={badge.text}>
                  <span aria-hidden="true">{badge.text}</span>
                  <span className="vh">, {badge.label}</span>
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
