import {
  useId,
  useRef,
  useState,
  useLayoutEffect,
  type ComponentProps,
} from "react";
import { createPortal } from "react-dom";

// Keep the select as the form control. Render the open menu outside scrolling panels.
export function ThemeSelect(props: ComponentProps<"select">) {
  const control = useRef<HTMLSelectElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const open = active !== null;
  const select = control.current;
  function toggle() {
    const field = control.current!;
    field.focus();
    setActive(open || !field.length ? null : Math.max(0, field.selectedIndex));
  }
  function choose(index: number) {
    const field = control.current!;
    if (!field.options[index] || field.options[index].disabled) return;
    setActive(null);
    field.focus();
    if (field.selectedIndex !== index) {
      field.selectedIndex = index;
      field.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
  useLayoutEffect(() => {
    if (!open || !select || !menu.current) return;
    const list = menu.current;
    function position() {
      const r = control.current!.getBoundingClientRect();
      const below = innerHeight - r.bottom - 10;
      const above = r.top - 10;
      const up = below < Math.min(310, list.scrollHeight) && above > below;
      Object.assign(list.style, {
        left:
          Math.max(6, Math.min(r.left, innerWidth - list.offsetWidth - 6)) +
          "px",
        top: up ? "auto" : r.bottom + 4 + "px",
        bottom: up ? innerHeight - r.top + 4 + "px" : "auto",
        maxHeight: Math.min(310, up ? above : below) + "px",
      });
    }
    const outside = (e: Event) => {
      if (e.target !== select && !list.contains(e.target as Node))
        setActive(null);
    };
    position();
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("scroll", outside, true);
    window.addEventListener("resize", position);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("scroll", outside, true);
      window.removeEventListener("resize", position);
    };
  }, [open, select]);
  useLayoutEffect(() => {
    if (active !== null)
      menu.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);
  return (
    <>
      <select
        {...props}
        ref={control}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? id + "-" + active : undefined}
        onBlur={() => setActive(null)}
        onMouseDown={(e) => {
          if (e.button === 0) {
            e.preventDefault();
            toggle();
          }
        }}
        onKeyDown={(e) => {
          const field = e.currentTarget;
          if (!open) {
            if (
              ["Enter", " ", "F4"].includes(e.key) ||
              (e.altKey && e.key === "ArrowDown")
            ) {
              e.preventDefault();
              toggle();
            }
            return;
          }
          if (e.key === "Tab") {
            setActive(null);
            return;
          }
          e.stopPropagation();
          if (
            ![
              "ArrowDown",
              "ArrowUp",
              "Home",
              "End",
              "Enter",
              " ",
              "Escape",
              "PageDown",
              "PageUp",
            ].includes(e.key)
          ) {
            setActive(null);
            return;
          }
          e.preventDefault();
          if (e.key === "Escape") setActive(null);
          else if (e.key === "Enter" || e.key === " ") choose(active);
          else {
            const move: Record<string, number> = {
              Home: -field.length,
              End: field.length,
              ArrowDown: 1,
              ArrowUp: -1,
              PageUp: -8,
              PageDown: 8,
            };
            setActive(
              Math.min(field.length - 1, Math.max(0, active + move[e.key])),
            );
          }
        }}
      />
      {open &&
        select &&
        createPortal(
          <div
            ref={menu}
            id={id}
            role="listbox"
            className="themeMenu"
            style={{ minWidth: select.getBoundingClientRect().width }}
            onMouseDown={(e) => e.preventDefault()}
          >
            {Array.from(select.options, (opt, i) => (
              <div
                key={i}
                id={id + "-" + i}
                role="option"
                aria-selected={opt.selected}
                className={i === active ? "focusedOption" : ""}
                onMouseMove={() => setActive(i)}
                onClick={() => choose(i)}
              >
                {opt.label}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
