'use client';

import React from 'react';
import { saveOnboardingStepAction } from '@/app/actions/dashboard';
import { merchantSignOutAction } from '@/app/actions/auth';
import StepByStepCardWizard, { WizardCardData } from '@/components/cards/StepByStepCardWizard';

interface IndividualOnboardingWizardProps {
  userEmail: string;
  defaultName?: string;
}

export default function IndividualOnboardingWizard({
  userEmail,
  defaultName = '',
}: IndividualOnboardingWizardProps) {
  const handleSaveStep = async (patch: Partial<WizardCardData>, cardId?: string) => {
    return await saveOnboardingStepAction({
      cardId,
      ...patch,
      email: userEmail,
    });
  };

  return (
    <StepByStepCardWizard
      mode="onboarding"
      userEmail={userEmail}
      initialValues={{ fullName: defaultName }}
      onSaveStep={handleSaveStep}
      topRightAction={
        <form action={merchantSignOutAction}>
          <button
            type="submit"
            className="min-h-[44px] px-3.5 py-2 rounded-xl kuwi-glass-interactive text-xs font-bold text-[#C8C8D6] hover:text-white cursor-pointer"
          >
            تسجيل الخروج
          </button>
        </form>
      }
    />
  );
}
