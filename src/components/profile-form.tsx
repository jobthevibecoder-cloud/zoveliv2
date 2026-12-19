"use client";

import { useActionState } from "react";
import { updateProfileAction } from "@/app/actions";

type ProfileFormState = {
  status: "idle" | "success" | "error";
  message: string;
};

const initialState: ProfileFormState = { status: "idle", message: "" };

export function ProfileForm({ displayName }: { displayName: string }) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initialState);

  return (
    <form action={formAction} className="form-stack compact">
      <label>
        Display name
        <input
          name="displayName"
          type="text"
          autoComplete="name"
          minLength={2}
          maxLength={80}
          defaultValue={displayName}
          required
        />
      </label>
      {state.message ? (
        <p className={state.status === "error" ? "notice notice-error" : "notice notice-success"} role={state.status === "error" ? "alert" : "status"}>
          {state.message}
        </p>
      ) : null}
      <button className="button button-outline" disabled={pending}>
        {pending ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
