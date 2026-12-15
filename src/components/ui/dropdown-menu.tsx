"use client";

import Link from "next/link";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cx } from "@/lib/cx";
import { Icon, type IconName } from "./icon";

const MenuContext = createContext<{ close: () => void } | null>(null);

const itemClasses =
  "flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left font-medium text-fg-strong hover:bg-raised focus:bg-raised focus-visible:outline-offset-[-2px]";

function enabledItems(menu: HTMLElement): HTMLElement[] {
  return Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]')).filter(
    (item) => !item.hasAttribute("disabled") && item.getAttribute("aria-disabled") !== "true",
  );
}

// A menu in the top layer is positioned against the viewport, so it is placed under its button
// here. Style properties are set through the CSSOM, which the strict CSP allows (unlike style
// attributes in markup).
function placeBelow(menu: HTMLElement, trigger: HTMLElement, align: "start" | "end") {
  const anchor = trigger.getBoundingClientRect();
  menu.style.inset = "auto";
  menu.style.margin = "0";
  menu.style.top = `${anchor.bottom + 4}px`;
  if (align === "end") {
    menu.style.right = `${document.documentElement.clientWidth - anchor.right}px`;
  } else {
    menu.style.left = `${anchor.left}px`;
  }
}

function flipAboveIfCramped(menu: HTMLElement, trigger: HTMLElement) {
  const anchor = trigger.getBoundingClientRect();
  const box = menu.getBoundingClientRect();
  if (box.bottom > window.innerHeight && anchor.top - box.height - 4 >= 0) {
    menu.style.top = `${anchor.top - box.height - 4}px`;
  }
}

export interface DropdownMenuProps {
  /** What the button shows. Its text is the button's accessible name. */
  trigger: ReactNode;
  /**
   * Only for a button that shows no text (an icon): its accessible name. Leave it out when the
   * button shows text, because a name that differs from the visible text fails WCAG 2.5.3.
   */
  triggerLabel?: string;
  align?: "start" | "end";
  children: ReactNode;
}

// An action menu following the ARIA menu button pattern. Opening, light-dismiss, Escape, and
// returning focus to the button come from the Popover API; the arrow-key behavior is added here.
export function DropdownMenu({
  triggerLabel,
  trigger,
  align = "end",
  children,
}: DropdownMenuProps) {
  const menuId = useId();
  const triggerId = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const focusOnOpen = useRef<"first" | "last">("first");
  const typeahead = useRef({ text: "", timer: 0 });
  const [open, setOpen] = useState(false);

  const close = () => {
    const menu = menuRef.current;
    if (menu?.matches(":popover-open")) menu.hidePopover();
  };

  // Placement is computed once when opened, so close if the page moves under it.
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return;
      close();
    };
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, [open]);

  const openFromKeyboard = (target: "first" | "last") => {
    focusOnOpen.current = target;
    menuRef.current?.showPopover();
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = enabledItems(event.currentTarget);
    if (items.length === 0) return;
    const current = items.indexOf(document.activeElement as HTMLElement);
    const focusItem = (index: number) => {
      event.preventDefault();
      items[(index + items.length) % items.length]?.focus();
    };

    switch (event.key) {
      case "ArrowDown":
        return focusItem(current + 1);
      case "ArrowUp":
        return focusItem(current === -1 ? items.length - 1 : current - 1);
      case "Home":
        return focusItem(0);
      case "End":
        return focusItem(items.length - 1);
      case "Tab":
        event.preventDefault();
        close();
        triggerRef.current?.focus();
        return;
      case " ":
        // Links do not activate on Space by themselves, but menu items must.
        if (document.activeElement instanceof HTMLAnchorElement) {
          event.preventDefault();
          document.activeElement.click();
        }
        return;
    }

    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      window.clearTimeout(typeahead.current.timer);
      typeahead.current.text += event.key.toLowerCase();
      typeahead.current.timer = window.setTimeout(() => {
        typeahead.current.text = "";
      }, 500);
      const typed = typeahead.current.text;
      const ordered = [...items.slice(current + 1), ...items.slice(0, current + 1)];
      const match = ordered.find((item) =>
        item.textContent?.trim().toLowerCase().startsWith(typed),
      );
      if (match) {
        event.preventDefault();
        match.focus();
      }
    }
  };

  return (
    <MenuContext.Provider value={{ close }}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        popoverTarget={menuId}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={triggerLabel}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            openFromKeyboard(event.key === "ArrowDown" ? "first" : "last");
          }
        }}
        className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 font-medium text-fg-strong hover:bg-raised"
      >
        {trigger}
        <Icon name="chevron-down" className="size-4 shrink-0" />
      </button>
      <div
        ref={menuRef}
        id={menuId}
        popover="auto"
        role="menu"
        aria-labelledby={triggerId}
        onKeyDown={onMenuKeyDown}
        onBeforeToggle={(event) => {
          if (event.newState === "open" && triggerRef.current) {
            placeBelow(event.currentTarget, triggerRef.current, align);
          }
        }}
        onToggle={(event) => {
          const isOpen = event.newState === "open";
          setOpen(isOpen);
          if (!isOpen || !triggerRef.current) return;
          flipAboveIfCramped(event.currentTarget, triggerRef.current);
          const items = enabledItems(event.currentTarget);
          (focusOnOpen.current === "last" ? items[items.length - 1] : items[0])?.focus();
          focusOnOpen.current = "first";
        }}
        className="min-w-52 rounded-lg border border-border bg-overlay p-1 text-fg shadow-overlay"
      >
        {children}
      </div>
    </MenuContext.Provider>
  );
}

type MenuItemBase = { icon?: IconName; children: ReactNode };

export function MenuItem({
  onSelect,
  icon,
  children,
  disabled,
}: MenuItemBase & { onSelect: () => void; disabled?: boolean }) {
  const menu = useContext(MenuContext);
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      disabled={disabled}
      onClick={() => {
        menu?.close();
        onSelect();
      }}
      className={cx(itemClasses, "disabled:cursor-not-allowed disabled:opacity-60")}
    >
      {icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  );
}

export function MenuLink({
  href,
  icon,
  children,
}: MenuItemBase & { href: ComponentProps<typeof Link>["href"] }) {
  const menu = useContext(MenuContext);
  return (
    <Link
      href={href}
      role="menuitem"
      tabIndex={-1}
      onClick={() => menu?.close()}
      className={itemClasses}
    >
      {icon ? <Icon name={icon} /> : null}
      {children}
    </Link>
  );
}

// For an item that runs a Server Action, such as signing out.
export function MenuFormButton({
  action,
  icon,
  children,
}: MenuItemBase & { action: (formData: FormData) => void | Promise<void> }) {
  const menu = useContext(MenuContext);
  return (
    <form action={action} role="none">
      <button
        type="submit"
        role="menuitem"
        tabIndex={-1}
        onClick={() => menu?.close()}
        className={itemClasses}
      >
        {icon ? <Icon name={icon} /> : null}
        {children}
      </button>
    </form>
  );
}

export function MenuSeparator() {
  return <div role="separator" className="my-1 h-px bg-border" />;
}
