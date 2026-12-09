"use client";

import type { ReactNode } from "react";
import { Suspense, useActionState } from "react";
import { BrowserTimeZoneField } from "./BrowserTimeZoneField";
import { NextRedirectField } from "./NextRedirectField";
import {
  setupCompanyAction,
  type AuthActionState,
} from "@/app/actions/auth";
import {
  AuthField,
  AuthInput,
  AuthMessage,
  AuthHeroPanel,
  AuthShell,
  SETUP_NEXT_STEPS,
  AuthSubmitButton,
} from "./AuthShell";
import { TradeSelectField } from "./TradeSelectField";

const initialState: AuthActionState = {};

type CompanySetupFormProps = {
  aboveCard?: ReactNode;
};

export function CompanySetupForm({ aboveCard }: CompanySetupFormProps) {
  const [state, formAction, pending] = useActionState(
    setupCompanyAction,
    initialState,
  );

  return (
    <AuthShell
      variant="onboarding"
      onboardingStep={{
        current: 1,
        total: 1,
        label: "Your company",
      }}
      title="Set up your company"
      description="One step. Then the app walks you through your prices and your first job."
      aboveCard={aboveCard}
      heroPanel={
        <AuthHeroPanel
          heading="One more step, then you are in."
          text="Name your company and the app sets itself up around your trade."
          steps={SETUP_NEXT_STEPS}
        />
      }
    >
      <form action={formAction} className="space-y-5" aria-busy={pending}>
        <BrowserTimeZoneField />
        <Suspense fallback={null}>
          <NextRedirectField />
        </Suspense>
        {state.error ? <AuthMessage tone="error">{state.error}</AuthMessage> : null}

        {aboveCard ? (
          <div className="relative py-1">
            <div className="absolute inset-x-0 top-1/2 border-t border-slate-200" />
            <p className="relative mx-auto w-fit bg-white px-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Or create your own company
            </p>
          </div>
        ) : null}

        <AuthField
          label="Company name"
          id="companyName"
          hint="Use your real business name — at least 2 characters."
        >
          <AuthInput
            id="companyName"
            name="companyName"
            type="text"
            autoComplete="organization"
            placeholder="Your company name"
            required
            minLength={2}
            disabled={pending}
          />
        </AuthField>

        <TradeSelectField disabled={pending} />

        <div className="pt-1">
          <AuthSubmitButton pending={pending}>
            Create my company
          </AuthSubmitButton>
        </div>
      </form>
    </AuthShell>
  );
}
