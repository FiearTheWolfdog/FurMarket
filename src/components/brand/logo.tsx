import Link from "next/link";
import { LogoMark } from "./logo-mark";

export function Logo() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2 rounded-md font-heading text-lg font-extrabold text-fg-strong"
    >
      <LogoMark className="size-7 text-primary" />
      FurMarket
    </Link>
  );
}
