import { useId, useRef, useState } from 'react';
import styles from './Tabs.module.css';

export default function Tabs({
  tabs = [],
  activeTab,
  defaultActiveTab,
  onChange,
  ariaLabel = 'Sections',
}) {
  const generatedId = useId().replaceAll(':', '');
  const tabRefs = useRef([]);
  const firstEnabledTab = tabs.find((tab) => !tab.disabled)?.id;
  const [uncontrolledTab, setUncontrolledTab] = useState(
    defaultActiveTab ?? firstEnabledTab
  );
  const selectedTab = activeTab ?? uncontrolledTab;
  const active = tabs.find((tab) => tab.id === selectedTab && !tab.disabled)
    ?? tabs.find((tab) => !tab.disabled);

  if (!active) return null;

  const selectTab = (tab) => {
    if (tab.disabled) return;
    if (activeTab === undefined) setUncontrolledTab(tab.id);
    onChange?.(tab.id);
  };

  const handleKeyDown = (event, index) => {
    let nextIndex;
    let direction = 0;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = index + 1;
      direction = 1;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = index - 1;
      direction = -1;
    } else if (event.key === 'Home') {
      nextIndex = tabs.findIndex((tab) => !tab.disabled);
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1;
      while (tabs[nextIndex]?.disabled) nextIndex -= 1;
    } else {
      return;
    }

    event.preventDefault();
    nextIndex = (nextIndex + tabs.length) % tabs.length;
    let checked = 0;
    while (tabs[nextIndex]?.disabled && checked < tabs.length) {
      nextIndex = (nextIndex + direction + tabs.length) % tabs.length;
      checked += 1;
    }
    const nextTab = tabs[nextIndex];
    if (!nextTab || nextTab.disabled) return;
    tabRefs.current[nextIndex]?.focus();
    selectTab(nextTab);
  };

  return (
    <div className={styles.tabs}>
      <div className={styles.list} role="tablist" aria-label={ariaLabel}>
        {tabs.map((tab, index) => {
          const selected = tab.id === active.id;
          const tabId = `${generatedId}-tab-${tab.id}`;
          return (
            <button
              key={tab.id}
              ref={(element) => { tabRefs.current[index] = element; }}
              id={tabId}
              type="button"
              role="tab"
              className={`${styles.tab} ${selected ? styles.selected : ''}`}
              aria-selected={selected}
              aria-controls={`${generatedId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              disabled={tab.disabled}
              onClick={() => selectTab(tab)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div
        id={`${generatedId}-panel-${active.id}`}
        className={styles.panel}
        role="tabpanel"
        aria-labelledby={`${generatedId}-tab-${active.id}`}
        tabIndex={0}
      >
        {active.content}
      </div>
    </div>
  );
}
