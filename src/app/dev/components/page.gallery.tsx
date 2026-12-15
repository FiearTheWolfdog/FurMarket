import type { Metadata } from "next";
import { PageContainer } from "@/components/layout/page-container";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, ButtonLink, IconButton } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { InteractiveDemos } from "./interactive-demos";

export const metadata: Metadata = { title: "Component gallery" };

const swatches = [
  ["page", "bg-page"],
  ["chrome", "bg-chrome"],
  ["raised", "bg-raised"],
  ["overlay", "bg-overlay"],
  ["border", "bg-border"],
  ["fg", "bg-fg"],
  ["muted", "bg-muted"],
  ["primary", "bg-primary"],
  ["focus", "bg-focus"],
  ["input-border", "bg-input-border"],
  ["danger", "bg-danger"],
  ["danger-solid", "bg-danger-solid"],
  ["success", "bg-success"],
  ["warning", "bg-warning"],
  ["info", "bg-info"],
] as const;

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="grid gap-5">
      <h2 id={id} className="border-b border-border pb-2 text-2xl font-bold text-fg-strong">
        {title}
      </h2>
      {children}
    </section>
  );
}

// Every shared component in every state, for development and for the browser tests that check
// accessibility, keyboard behavior, and both themes. This route does not exist in a production
// build (see next.config.ts).
export default function ComponentGalleryPage() {
  return (
    <PageContainer width="lg" className="grid gap-12">
      <header className="grid gap-2">
        <h1 className="text-4xl font-extrabold text-fg-strong">Component gallery</h1>
        <p className="text-muted">
          Development only. Switch the theme in the footer to check both palettes.
        </p>
      </header>

      <Section id="colors" title="Colors">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {swatches.map(([name, swatch]) => (
            <li key={name} className="grid gap-1.5 text-sm">
              <span
                className={`h-12 rounded-md border border-border ${swatch}`}
                aria-hidden="true"
              />
              <span className="text-muted">{name}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="buttons" title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button disabled>Disabled</Button>
          <Button loading loadingLabel="Saving...">
            Save
          </Button>
          <Button size="lg">Large</Button>
          <ButtonLink href="/register" variant="secondary">
            A link styled as a button
          </ButtonLink>
          <IconButton icon="x" label="Close" variant="secondary" />
          <IconButton icon="menu" label="Open navigation" />
        </div>
      </Section>

      <Section id="feedback" title="Alerts, badges, and status">
        <div className="grid max-w-2xl gap-3">
          <Alert tone="error" title="Could not save">
            Your changes were not saved. Try again.
          </Alert>
          <Alert tone="success" title="Saved">
            Your profile is up to date.
          </Alert>
          <Alert tone="warning" title="Heads up">
            This link expires in an hour.
          </Alert>
          <Alert tone="info">Alerts without a title work too.</Alert>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>Neutral</Badge>
          <Badge tone="info">Info</Badge>
          <StatusBadge tone="success">Open for commissions</StatusBadge>
          <StatusBadge tone="warning">Waitlist</StatusBadge>
          <StatusBadge tone="danger">Closed</StatusBadge>
        </div>
      </Section>

      <Section id="loading" title="Loading, empty, and error states">
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardTitle as="h3">Loading</CardTitle>
            <div className="mt-4 grid gap-4" aria-busy="true">
              <Spinner label="Loading listings" showLabel />
              <div className="flex items-center gap-3">
                <Skeleton className="size-11 rounded-full" />
                <Skeleton className="h-4 w-40" />
              </div>
              <SkeletonText lines={3} />
            </div>
          </Card>
          <Card>
            <CardTitle as="h3">Avatars</CardTitle>
            <CardDescription>Initials stand in until there is a picture.</CardDescription>
            <div className="mt-4 flex items-end gap-3">
              <Avatar name="Fox Girl" size="sm" />
              <Avatar name="Fox Girl" />
              <Avatar name="Fox Girl" size="lg" />
              <Avatar name="Wolf" />
            </div>
          </Card>
        </div>
        <EmptyState
          title="No commissions yet"
          description="When someone sends you a request it will show up here."
          action={<ButtonLink href="/register">Browse creators</ButtonLink>}
        />
        <div className="max-w-2xl">
          <ErrorState
            description="We could not load your listings. Trying again often fixes it."
            reference="9f3a-21c4"
            action={<Button variant="secondary">Try again</Button>}
          />
        </div>
      </Section>

      <Section id="pagination" title="Pagination">
        <div className="grid gap-4">
          <Pagination
            page={1}
            pageCount={12}
            hrefForPage={(page) => `?page=${page}`}
            label="First page"
          />
          <Pagination
            page={6}
            pageCount={12}
            hrefForPage={(page) => `?page=${page}`}
            label="Middle page"
          />
          <Pagination
            page={12}
            pageCount={12}
            hrefForPage={(page) => `?page=${page}`}
            label="Last page"
          />
        </div>
      </Section>

      <Section id="interactive" title="Forms, dialogs, menus, tabs, and toasts">
        <InteractiveDemos />
      </Section>
    </PageContainer>
  );
}
