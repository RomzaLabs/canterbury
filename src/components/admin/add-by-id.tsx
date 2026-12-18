import { useId } from "react";
import { addMember } from "@/app/admin/actions";
import { ADD, LINK, MEMBERSHIP_OPTIONS } from "@/app/admin/content";
import { Button, Choice, Field } from "@/components/pnk";

/** Why the add form was not accepted, and what was typed into it. */
export interface AddError {
  /** The field the error is about. */
  field: "id" | "handle";
  id: string;
  handle: string;
  /** The word or two that names the error, as in "Check the ID". */
  label: string;
  message: string;
}

/**
 * Makes a member of someone by their Discord ID, before their first login:
 * the ID, the RSI handle, Main or Affiliate, and Add. It posts to a Server
 * Action and needs no JavaScript.
 *
 * It is a quiet box under the two lists, not a Frame: it is the exception, and
 * the lists are the page.
 *
 * From lg up the form is one line. Below that it stacks, and each control
 * takes the full width.
 *
 * A form that was not accepted comes back with both fields as typed, and says
 * what is wrong under the field it is about.
 */
export function AddById({ error }: { error?: AddError }) {
  const titleId = useId();
  const wrong = (field: AddError["field"]) => (error?.field === field ? error : undefined);

  return (
    <section aria-labelledby={titleId} className="border border-(--eu-border-soft) p-3.5">
      <h3
        id={titleId}
        className="font-telop text-xs leading-none font-bold tracking-[0.08em] text-(--eu-muted) uppercase"
      >
        {ADD.title}
      </h3>
      <p className="mt-[5px] mb-3 font-mono text-[13px] leading-[1.4] text-(--eu-muted)">
        {ADD.intro}
      </p>
      <form
        action={addMember}
        className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] lg:items-start lg:gap-3.5"
      >
        <Field
          label={ADD.id}
          name="discordId"
          defaultValue={error?.id}
          placeholder={ADD.idPlaceholder}
          inputMode="numeric"
          error={wrong("id")?.message}
          errorLabel={wrong("id")?.label}
        />
        <Field
          label={LINK.handle}
          name="handle"
          defaultValue={error?.handle}
          placeholder={LINK.handlePlaceholder}
          error={wrong("handle")?.message}
          errorLabel={wrong("handle")?.label}
        />
        <Choice
          label={LINK.membership}
          name="membership"
          options={MEMBERSHIP_OPTIONS}
          defaultValue="AFFILIATE"
          block
        />
        {/* From lg up the button drops by the height of a label, to line up with the controls. */}
        <div className="lg:pt-5">
          <Button type="submit" className="max-lg:w-full">
            {ADD.submit}
          </Button>
        </div>
      </form>
    </section>
  );
}
