"use client";
import {
  forwardRef,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Check, ChevronDown, Search } from "lucide-react";
type Option = { name: string; value?: string; historical?: boolean };
const optionValue = (option: Option) => option.value ?? option.name;
type Props = {
  label: string;
  name: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  onBlur: () => void;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
  required?: boolean;
};
/** Search is temporary UI state; only choosing a configured option changes the form value. */
export const SearchableSelect = forwardRef<HTMLInputElement, Props>(
  function SearchableSelect(
    {
      label,
      name,
      value,
      options,
      onChange,
      onBlur,
      invalid,
      describedBy,
      disabled,
      required = true,
    },
    forwardedRef,
  ) {
    const displayed =
      options.find((o) => optionValue(o) === value)?.name ?? value;
    const id = useId(),
      listId = `${id}-options`;
    const root = useRef<HTMLDivElement>(null),
      input = useRef<HTMLInputElement | null>(null);
    const [open, setOpen] = useState(false),
      [query, setQuery] = useState(""),
      [active, setActive] = useState(0);
    const [placement, setPlacement] = useState({ up: false, height: 240 });
    const filtered = options.filter((option) =>
      option.name
        .toLocaleLowerCase("en-IN")
        .includes(query.trim().toLocaleLowerCase("en-IN")),
    );
    const expanded = open && !disabled;
    const activeIndex = Math.min(active, filtered.length - 1);
    function show() {
      if (disabled) return;
      setQuery("");
      setActive(
        Math.max(
          0,
          options.findIndex((option) => optionValue(option) === value),
        ),
      );
      setOpen(true);
    }
    function close() {
      setOpen(false);
      setQuery("");
    }
    function choose(option: Option) {
      onChange(optionValue(option));
      close();
      input.current?.focus({ preventScroll: true });
    }
    useEffect(() => {
      if (!expanded) return;
      const outside = (event: PointerEvent) => {
        if (
          event.target instanceof Node &&
          !root.current?.contains(event.target)
        )
          close();
      };
      document.addEventListener("pointerdown", outside);
      return () => document.removeEventListener("pointerdown", outside);
    }, [expanded]);
    useLayoutEffect(() => {
      if (!expanded) return;
      const position = () => {
        const rect = root.current?.getBoundingClientRect();
        if (!rect) return;
        const viewport = window.visualViewport;
        const top = viewport?.offsetTop || 0,
          bottom = top + (viewport?.height || innerHeight);
        const below = bottom - rect.bottom - 12,
          above = rect.top - top - 12;
        const up = below < 220 && above > below;
        setPlacement({
          up,
          height: Math.max(72, Math.min(240, (up ? above : below) - 56)),
        });
      };
      position();
      window.addEventListener("resize", position);
      window.addEventListener("scroll", position, true);
      window.visualViewport?.addEventListener("resize", position);
      return () => {
        window.removeEventListener("resize", position);
        window.removeEventListener("scroll", position, true);
        window.visualViewport?.removeEventListener("resize", position);
      };
    }, [expanded]);
    useEffect(() => {
      if (expanded && activeIndex >= 0)
        document
          .getElementById(`${listId}-${activeIndex}`)
          ?.scrollIntoView({ block: "nearest" });
    }, [expanded, activeIndex, listId]);
    return (
      <div
        className="search-select"
        ref={root}
        onBlur={(event) => {
          if (
            !event.currentTarget.contains(event.relatedTarget as Node | null)
          ) {
            close();
            onBlur();
          }
        }}
      >
        <label className="search-select-label" htmlFor={id}>
          {label}
        </label>
        <div
          className={`search-select-control ${expanded ? "is-open" : ""} ${invalid ? "is-invalid" : ""}`}
        >
          <Search size={16} className="search-select-icon" aria-hidden="true" />
          <input
            id={id}
            name={name}
            ref={(node) => {
              input.current = node;
              if (typeof forwardedRef === "function") forwardedRef(node);
              else if (forwardedRef) forwardedRef.current = node;
            }}
            role="combobox"
            type="text"
            value={expanded ? query : displayed}
            placeholder={
              expanded
                ? `Search ${label.toLowerCase()}…`
                : `Select ${label.toLowerCase()}`
            }
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            disabled={disabled}
            aria-expanded={expanded}
            aria-controls={expanded ? listId : undefined}
            aria-autocomplete="list"
            aria-haspopup="listbox"
            aria-activedescendant={
              expanded && activeIndex >= 0
                ? `${listId}-${activeIndex}`
                : undefined
            }
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            aria-required={required}
            onFocus={show}
            onClick={() => {
              if (!expanded) show();
            }}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
              setOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Escape" && expanded) {
                event.preventDefault();
                event.stopPropagation();
                close();
                return;
              }
              if (event.key === "Tab") {
                close();
                return;
              }
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                if (!expanded) {
                  show();
                  return;
                }
                setActive((index) => {
                  if (!filtered.length) return 0;
                  return (
                    (index +
                      (event.key === "ArrowDown" ? 1 : -1) +
                      filtered.length) %
                    filtered.length
                  );
                });
                return;
              }
              if (expanded && (event.key === "Home" || event.key === "End")) {
                event.preventDefault();
                setActive(
                  event.key === "Home" ? 0 : Math.max(0, filtered.length - 1),
                );
                return;
              }
              if (expanded && event.key === "Enter") {
                event.preventDefault();
                event.stopPropagation();
                if (activeIndex >= 0) choose(filtered[activeIndex]);
                return;
              }
            }}
          />
          <button
            type="button"
            aria-label={`${expanded ? "Close" : "Show"} ${label.toLowerCase()} options`}
            disabled={disabled}
            tabIndex={-1}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => {
              if (expanded) close();
              else {
                input.current?.focus({ preventScroll: true });
                show();
              }
            }}
          >
            <ChevronDown size={17} aria-hidden="true" />
          </button>
        </div>
        {expanded && (
          <div
            className={`search-select-popup ${placement.up ? "opens-up" : ""}`}
          >
            <div className="search-select-caption">
              {displayed ? `Selected: ${displayed}` : "Choose an option"}
            </div>
            <div
              role="listbox"
              id={listId}
              aria-label={`${label} options`}
              style={{ maxHeight: placement.height }}
            >
              {filtered.map((option, index) => (
                <div
                  role="option"
                  id={`${listId}-${index}`}
                  aria-selected={optionValue(option) === value}
                  key={optionValue(option)}
                  className={`search-select-option ${activeIndex === index ? "is-active" : ""}`}
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => choose(option)}
                  onPointerMove={(event) => {
                    if (event.pointerType === "mouse") setActive(index);
                  }}
                >
                  <span>
                    {option.name}
                    {option.historical && <small> (recorded label)</small>}
                  </span>
                  {optionValue(option) === value && (
                    <Check size={16} aria-hidden="true" />
                  )}
                </div>
              ))}
            </div>
            {!filtered.length && (
              <p className="search-select-empty">
                No matching options. Try another search.
              </p>
            )}
            <span role="status" className="sr-only">
              {filtered.length} {filtered.length === 1 ? "option" : "options"}{" "}
              available.
            </span>
          </div>
        )}
      </div>
    );
  },
);
