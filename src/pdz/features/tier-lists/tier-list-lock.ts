import {
  SectionLock,
  sectionById,
} from '@pdz/features/league-zone/tournament-settings/settings-schema';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';

export const DRAFT_RULES_LOCK = sectionById('draft').lock as SectionLock;

export const TIER_LIST_LOCKED_CODE = 'LR-TIER-011';

export function confirmDraftRulesUnlock(dialogs: DialogService): Promise<boolean> {
  return dialogs.confirm(DRAFT_RULES_LOCK.unlockTitle, {
    message: DRAFT_RULES_LOCK.unlockMessage,
    confirmLabel: 'Unlock',
    confirmColor: 'danger',
  });
}
