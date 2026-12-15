import type { ReactNode } from "react";
import { PageContainer } from "@/components/layout/page-container";

// Sign-in, registration, and email confirmation share one narrow column. The site header,
// footer, and <main> come from the root layout.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <PageContainer width="sm">{children}</PageContainer>;
}
