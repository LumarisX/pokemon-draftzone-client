import { sectionById } from '@pdz/features/league-zone/tournament-settings/settings-schema';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { confirmDraftRulesUnlock, DRAFT_RULES_LOCK } from './tier-list-lock';

describe('tier list lock', () => {
  it('uses the Draft Rules lock from the settings page', () => {
    expect(DRAFT_RULES_LOCK).toBe(sectionById('draft').lock);
  });

  it('asks with the same title and warning as unlocking Draft Rules in settings', async () => {
    const confirm = jest.fn().mockResolvedValue(true);
    const dialogs = { confirm } as unknown as DialogService;

    await expect(confirmDraftRulesUnlock(dialogs)).resolves.toBe(true);

    expect(confirm).toHaveBeenCalledWith('Unlock Draft Rules?', {
      message: DRAFT_RULES_LOCK.unlockMessage,
      confirmLabel: 'Unlock',
      confirmColor: 'danger',
    });
  });
});
