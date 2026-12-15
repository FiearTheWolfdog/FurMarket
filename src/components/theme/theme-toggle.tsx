"use client";

import { useState } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import type { Theme } from "@/lib/theme";
import { applyTheme } from "./apply-theme";

const options: { value: Theme; label: string; icon: IconName }[] = [
  { value: "dark", label: "Dark", icon: "moon" },
  { value: "light", label: "Light", icon: "sun" },
  { value: "system", label: "System", icon: "monitor" },
];

// Three radio buttons in a group, so the arrow keys and screen reader announcements come from the
// browser. The choice is applied at once and saved in a cookie that the server reads, so the next
// page is rendered in the right colors from the first paint.
export function ThemeToggle({ initial }: { initial: Theme }) {
  const [theme, setTheme] = useState(initial);

  const choose = (next: Theme) => {
    setTheme(next);
    applyTheme(next);
  };

  return (
    <fieldset className="inline-flex rounded-lg border border-border p-0.5">
      <legend className="sr-only">Theme</legend>
      {options.map((option) => (
        <label key={option.value} className="relative cursor-pointer">
          <input
            type="radio"
            name="theme"
            value={option.value}
            checked={theme === option.value}
            onChange={() => choose(option.value)}
            className="peer sr-only"
          />
          <span className="flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-muted peer-checked:bg-primary peer-checked:text-primary-fg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus hover:text-fg-strong peer-checked:hover:text-primary-fg">
            <Icon name={option.icon} />
            {option.label}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
