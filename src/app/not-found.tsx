import { PageContainer } from "@/components/layout/page-container";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <PageContainer className="flex min-h-[50dvh] flex-col justify-center gap-4">
      <p className="text-sm font-medium tracking-widest text-muted uppercase">Error 404</p>
      <h1 className="text-3xl font-extrabold text-fg-strong">Page not found</h1>
      <p>The page you are looking for does not exist or is not available to you.</p>
      <div>
        <ButtonLink href="/" variant="secondary">
          Back to the home page
        </ButtonLink>
      </div>
    </PageContainer>
  );
}
