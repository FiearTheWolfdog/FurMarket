"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu, MenuItem, MenuLink, MenuSeparator } from "@/components/ui/dropdown-menu";
import { CheckboxField, RadioGroupField, SwitchField } from "@/components/ui/choice-fields";
import { SelectField, TextField, TextareaField } from "@/components/ui/fields";
import { FormErrorSummary, type SummaryError } from "@/components/ui/form-error-summary";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-4">
      <h3 className="text-lg font-bold text-fg-strong">{title}</h3>
      {children}
    </div>
  );
}

function FormDemo() {
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [submission, setSubmission] = useState({});

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const found: Record<string, string[]> = {};
    if (!String(data.get("name") ?? "").trim()) found.name = ["Enter your name."];
    if (!String(data.get("email") ?? "").includes("@"))
      found.email = ["Enter a valid email address."];
    if (!data.get("visibility")) found.visibility = ["Choose who can see your profile."];
    if (!data.get("agree")) found.agree = ["Confirm that you have read the rules."];
    setErrors(found);
    setSubmission({});
  };

  const summary: SummaryError[] = [
    ...(errors.name ? [{ href: "#demo-name", message: errors.name.join(" ") }] : []),
    ...(errors.email ? [{ href: "#demo-email", message: errors.email.join(" ") }] : []),
    ...(errors.visibility
      ? [{ href: "#demo-visibility", message: errors.visibility.join(" ") }]
      : []),
    ...(errors.agree ? [{ href: "#demo-agree", message: errors.agree.join(" ") }] : []),
  ];

  return (
    <Block title="Form with error summary (submit it empty)">
      <form noValidate onSubmit={onSubmit} aria-label="Demo form" className="grid max-w-lg gap-5">
        <FormErrorSummary errors={summary} focusToken={submission} />
        <TextField id="demo-name" name="name" label="Name" required errors={errors.name} />
        <TextField
          id="demo-email"
          name="email"
          label="Email"
          type="email"
          required
          hint="We never show this publicly."
          errors={errors.email}
        />
        <TextareaField name="bio" label="Short bio" hint="Optional. Up to 300 characters." />
        <SelectField name="timezone" label="Time zone" defaultValue="utc">
          <option value="utc">UTC</option>
          <option value="et">Eastern Time</option>
          <option value="pt">Pacific Time</option>
        </SelectField>
        <RadioGroupField
          id="demo-visibility"
          legend="Who can see your profile"
          name="visibility"
          required
          errors={errors.visibility}
          options={[
            { value: "public", label: "Everyone", description: "Search engines may list it." },
            { value: "members", label: "Signed-in members only" },
          ]}
        />
        <SwitchField
          name="updates"
          label="Email me about new features"
          hint="At most once a month."
        />
        <CheckboxField
          id="demo-agree"
          name="agree"
          label="I have read the community rules"
          errors={errors.agree}
        />
        <TextField name="locked" label="Locked field" defaultValue="Cannot be changed" disabled />
        <div>
          <Button type="submit">Save changes</Button>
        </div>
      </form>
    </Block>
  );
}

function DialogDemo() {
  const { toast } = useToast();
  const [dialog, setDialog] = useState(false);
  const [confirm, setConfirm] = useState<"none" | "default" | "danger">("none");
  const [pending, setPending] = useState(false);

  const confirmAction = () => {
    setPending(true);
    window.setTimeout(() => {
      setPending(false);
      setConfirm("none");
      toast({ title: "Done", description: "The action finished." });
    }, 2000);
  };

  return (
    <Block title="Dialogs">
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => setDialog(true)}>Open dialog</Button>
        <Button variant="secondary" onClick={() => setConfirm("default")}>
          Open confirm dialog
        </Button>
        <Button variant="danger" onClick={() => setConfirm("danger")}>
          Open destructive confirm
        </Button>
      </div>
      <Dialog
        open={dialog}
        onClose={() => setDialog(false)}
        title="Edit display name"
        description="This is the name other people see."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(false)}>
              Cancel
            </Button>
            <Button onClick={() => setDialog(false)}>Save</Button>
          </>
        }
      >
        <TextField name="dialog-name" label="Display name" defaultValue="Fox" data-autofocus />
      </Dialog>
      <ConfirmDialog
        open={confirm === "default"}
        onCancel={() => setConfirm("none")}
        onConfirm={confirmAction}
        title="Publish this listing?"
        description="It becomes visible to everyone straight away."
        confirmLabel="Publish"
        pending={pending}
      />
      <ConfirmDialog
        open={confirm === "danger"}
        onCancel={() => setConfirm("none")}
        onConfirm={confirmAction}
        title="Delete this listing?"
        description="This cannot be undone."
        confirmLabel="Delete listing"
        tone="danger"
        pending={pending}
      />
    </Block>
  );
}

function MenuAndToastDemo() {
  const { toast } = useToast();
  return (
    <Block title="Menu and toasts">
      <div className="flex flex-wrap items-center gap-3">
        <DropdownMenu trigger={<span>Actions</span>} align="start">
          <MenuItem icon="check" onSelect={() => toast({ title: "Marked as done" })}>
            Mark as done
          </MenuItem>
          <MenuLink href="/legal/terms" icon="info">
            Read the rules
          </MenuLink>
          <MenuSeparator />
          <MenuItem icon="x" disabled onSelect={() => undefined}>
            Not available
          </MenuItem>
          <MenuItem
            icon="alert-triangle"
            onSelect={() => toast({ tone: "error", title: "That did not work" })}
          >
            Report a problem
          </MenuItem>
        </DropdownMenu>
        <Button
          variant="secondary"
          onClick={() => toast({ title: "Saved", description: "Your changes are live." })}
        >
          Success toast
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            toast({ tone: "info", title: "Heads up", description: "A new version is available." })
          }
        >
          Info toast
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            toast({
              tone: "error",
              title: "Could not save",
              description: "Check your connection and try again.",
            })
          }
        >
          Error toast
        </Button>
        <Button
          variant="secondary"
          onClick={() => toast({ title: "Stays until dismissed", duration: null })}
        >
          Persistent toast
        </Button>
        <Button variant="secondary" onClick={() => toast({ title: "Timed note", duration: 2500 })}>
          Timed toast (2.5 seconds)
        </Button>
      </div>
    </Block>
  );
}

function TabsDemo() {
  return (
    <Block title="Tabs">
      <Tabs
        label="Demo sections"
        items={[
          { id: "about", label: "About", content: <p>About this creator.</p> },
          { id: "portfolio", label: "Portfolio", content: <p>Portfolio pieces would be here.</p> },
          { id: "terms", label: "Terms", content: <p>Commission terms would be here.</p> },
        ]}
      />
    </Block>
  );
}

export function InteractiveDemos() {
  return (
    <div className="grid gap-10">
      <FormDemo />
      <DialogDemo />
      <MenuAndToastDemo />
      <TabsDemo />
    </div>
  );
}
