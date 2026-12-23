import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SEARCH_ENGINES } from "../settings";

export default function SearchForm({
  searchEngine,
  onSearchEngineChange,
  onSubmit,
  searchInputRef,
}) {
  const [isEngineMenuOpen, setIsEngineMenuOpen] = useState(false);
  const [activeEngineIndex, setActiveEngineIndex] = useState(0);
  const [engineMenuPlacement, setEngineMenuPlacement] = useState("above");
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const optionRefs = useRef([]);
  const selectedEngineIndex = Math.max(
    0,
    SEARCH_ENGINES.findIndex((engine) => engine.value === searchEngine),
  );
  const selectedEngine = SEARCH_ENGINES[selectedEngineIndex];

  useEffect(() => {
    if (isEngineMenuOpen) optionRefs.current[activeEngineIndex]?.focus();
  }, [activeEngineIndex, isEngineMenuOpen]);

  useLayoutEffect(() => {
    if (!isEngineMenuOpen) return;
    const triggerBounds = triggerRef.current?.getBoundingClientRect();
    const menuBounds = menuRef.current?.getBoundingClientRect();
    if (!triggerBounds || !menuBounds) return;

    const spaceAbove = triggerBounds.top;
    const spaceBelow = window.innerHeight - triggerBounds.bottom;
    setEngineMenuPlacement(
      spaceAbove >= menuBounds.height + 8 || spaceAbove >= spaceBelow
        ? "above"
        : "below",
    );
  }, [isEngineMenuOpen]);

  useEffect(() => {
    if (!isEngineMenuOpen) return undefined;
    function closeOnOutsidePointer(event) {
      if (
        triggerRef.current?.contains(event.target) ||
        menuRef.current?.contains(event.target)
      ) return;
      setIsEngineMenuOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [isEngineMenuOpen]);

  function openEngineMenu() {
    setActiveEngineIndex(selectedEngineIndex);
    setIsEngineMenuOpen(true);
  }

  function selectEngine(engine) {
    onSearchEngineChange(engine.value);
    setActiveEngineIndex(SEARCH_ENGINES.indexOf(engine));
    setIsEngineMenuOpen(false);
    triggerRef.current?.focus();
  }

  function handleTriggerKeyDown(event) {
    if (event.key === "Escape" && isEngineMenuOpen) {
      event.preventDefault();
      setIsEngineMenuOpen(false);
      return;
    }
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      openEngineMenu();
    }
  }

  function handleOptionKeyDown(event, index) {
    let nextIndex;
    if (event.key === "ArrowDown") nextIndex = (index + 1) % SEARCH_ENGINES.length;
    else if (event.key === "ArrowUp") nextIndex = (index - 1 + SEARCH_ENGINES.length) % SEARCH_ENGINES.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = SEARCH_ENGINES.length - 1;
    else if (event.key === "Escape") {
      event.preventDefault();
      setIsEngineMenuOpen(false);
      triggerRef.current?.focus();
      return;
    } else return;
    event.preventDefault();
    setActiveEngineIndex(nextIndex);
  }

  function closeMenuWhenFocusLeaves(event) {
    const nextTarget = event.relatedTarget;
    if (!triggerRef.current?.contains(nextTarget) && !menuRef.current?.contains(nextTarget)) {
      setIsEngineMenuOpen(false);
    }
  }

  return (
    <div className="search-widget" onBlurCapture={closeMenuWhenFocusLeaves}>
      <form className="search-form" onSubmit={onSubmit}>
        <label className="sr-only" htmlFor="search-input">Search the web</label>
        <span className="search-mark" aria-hidden="true" />
        <input
          id="search-input"
          ref={searchInputRef}
          name="q"
          type="search"
          placeholder="What are we looking for?"
          autoComplete="off"
          spellCheck="false"
          required
        />
        <div className="search-engine-picker">
          <button
            ref={triggerRef}
            className="search-engine-trigger"
            type="button"
            aria-label={`Search engine: ${selectedEngine.label}`}
            aria-haspopup="listbox"
            aria-expanded={isEngineMenuOpen}
            aria-controls={isEngineMenuOpen ? "search-engine-options" : undefined}
            onClick={() => isEngineMenuOpen ? setIsEngineMenuOpen(false) : openEngineMenu()}
            onKeyDown={handleTriggerKeyDown}
          >
            <span>{selectedEngine.label}</span>
            <span className="search-engine-chevron" aria-hidden="true" />
          </button>
          {isEngineMenuOpen && (
            <div
              id="search-engine-options"
              ref={menuRef}
              className={`search-engine-menu search-engine-menu--${engineMenuPlacement}`}
              role="listbox"
              aria-label="Choose a search engine"
            >
              {SEARCH_ENGINES.map((engine, index) => (
                <button
                  key={engine.value}
                  ref={(element) => { optionRefs.current[index] = element; }}
                  className="search-engine-option"
                  type="button"
                  role="option"
                  aria-selected={engine.value === searchEngine}
                  tabIndex={index === activeEngineIndex ? 0 : -1}
                  onFocus={() => setActiveEngineIndex(index)}
                  onKeyDown={(event) => handleOptionKeyDown(event, index)}
                  onClick={() => selectEngine(engine)}
                >
                  <span>{engine.label}</span>
                  <span className="search-engine-check" aria-hidden="true">
                    {engine.value === searchEngine ? "✓" : ""}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <button className="search-submit" type="submit" aria-label="Search">
          <span aria-hidden="true">↗</span>
        </button>
      </form>
    </div>
  );
}
