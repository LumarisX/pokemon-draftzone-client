import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiError } from '@pdz/core/services/api-error';
import { apiErrorMessage } from '@pdz/core/services/api.service';
import { RoleService } from '@pdz/core/services/role.service';
import { ButtonComponent } from '@pdz/shared/buttons/button/button.component';
import { CardComponent } from '@pdz/shared/data/card/card.component';
import { SkeletonLayoutComponent } from '@pdz/shared/data/skeleton/skeleton-layout.component';
import { ConfirmDialogData } from '@pdz/shared/dialogs/confirm-dialog/confirm-dialog.component';
import { DialogService } from '@pdz/shared/dialogs/dialog/dialog.service';
import { EmptyStateComponent } from '@pdz/shared/feedback/empty-state/empty-state.component';
import { ToastService } from '@pdz/shared/feedback/toast/toast.service';
import { CheckComponent } from '@pdz/shared/inputs/choice/check.component';
import { ChoiceDirective } from '@pdz/shared/inputs/choice/choice.directive';
import { FieldComponent } from '@pdz/shared/inputs/field/field.component';
import { InputDirective } from '@pdz/shared/inputs/field/input.directive';
import { PageHeaderComponent } from '@pdz/shared/layout/page-header/page-header.component';
import { PageComponent } from '@pdz/shared/layout/page/page.component';
import { Observable } from 'rxjs';
import { AdminNavComponent } from '../admin-nav.component';
import {
  AccountDescription,
  AccountMatch,
  AdminService,
  GrantableRole,
} from '../admin.service';

export const ADMIN_NOTE_MAX = 300;

const PROFILE_ID_PATTERN = /[0-9a-f]{24}/i;

export function extractProfileId(value: string): string | null {
  const match = PROFILE_ID_PATTERN.exec(value);
  return match ? match[0].toLowerCase() : null;
}

export interface RoleOption {
  role: GrantableRole;
  label: string;
  description: string;
  ownerOnly: boolean;
}

export const ROLE_OPTIONS: RoleOption[] = [
  {
    role: 'tournament-creator',
    label: 'Tournament Creator',
    description: 'Can create leagues and tournaments during the beta.',
    ownerOnly: false,
  },
  {
    role: 'admin',
    label: 'Admin',
    description: 'Can use every admin page.',
    ownerOnly: true,
  },
  {
    role: 'dev',
    label: 'Dev',
    description: 'Grants nothing yet.',
    ownerOnly: true,
  },
];

export type AccountAction =
  | 'reset-name'
  | 'lock'
  | 'unlock'
  | 'transfer'
  | 'undo-transfer'
  | 'undo-merge';

const ACTION_CONFIRM: Record<
  AccountAction,
  { heading: string; data: ConfirmDialogData; fallback: string }
> = {
  'reset-name': {
    heading: 'Reset Display Name',
    data: {
      message: 'Replaces their display name with a generic one.',
      confirmLabel: 'Reset Name',
      confirmColor: 'danger',
    },
    fallback: 'Could not reset that display name.',
  },
  lock: {
    heading: 'Lock Account',
    data: {
      message: 'Blocks every sign-in to this account.',
      confirmLabel: 'Lock Account',
      confirmColor: 'danger',
    },
    fallback: 'Could not lock that account.',
  },
  unlock: {
    heading: 'Unlock Account',
    data: {
      message: 'Lets every sign-in reach this account again.',
      confirmLabel: 'Unlock Account',
    },
    fallback: 'Could not unlock that account.',
  },
  transfer: {
    heading: 'Transfer Sign-In',
    data: {
      message: "Moves the new account's sign-in here and deletes the new account.",
      confirmLabel: 'Transfer',
      confirmColor: 'danger',
    },
    fallback: 'Could not transfer that sign-in.',
  },
  'undo-transfer': {
    heading: 'Undo Transfer',
    data: {
      message: 'Sends the last transferred sign-in back to its own account.',
      confirmLabel: 'Undo Transfer',
      confirmColor: 'danger',
    },
    fallback: 'Could not undo that transfer.',
  },
  'undo-merge': {
    heading: 'Undo Merge',
    data: {
      message: 'Splits off the last account merged into this one.',
      confirmLabel: 'Undo Merge',
      confirmColor: 'danger',
    },
    fallback: 'Could not undo that merge.',
  },
};

function grantable(roles: readonly string[]): GrantableRole[] {
  return ROLE_OPTIONS.map((option) => option.role).filter((role) =>
    roles.includes(role),
  );
}

@Component({
  selector: 'pdz-admin-accounts',
  imports: [
    DatePipe,
    FormsModule,
    AdminNavComponent,
    ButtonComponent,
    CardComponent,
    CheckComponent,
    ChoiceDirective,
    EmptyStateComponent,
    FieldComponent,
    InputDirective,
    PageComponent,
    PageHeaderComponent,
    SkeletonLayoutComponent,
  ],
  templateUrl: './admin-accounts.component.html',
  styleUrl: './admin-accounts.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAccountsComponent {
  private readonly admin = inject(AdminService);
  private readonly dialogs = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly me = toSignal(inject(RoleService).me$, {
    initialValue: null,
  });

  protected readonly noteMax = ADMIN_NOTE_MAX;
  protected readonly roleOptions = ROLE_OPTIONS;

  protected readonly profile = signal('');
  protected readonly profileError = signal<string | null>(null);
  protected readonly lookedUp = signal<string | null>(null);
  protected readonly searching = signal(false);
  protected readonly looking = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly matches = signal<AccountMatch[] | null>(null);
  protected readonly account = signal<AccountDescription | null>(null);
  private retryLast: (() => void) | null = null;

  protected readonly note = signal('');
  protected readonly roles = signal<GrantableRole[]>([]);
  protected readonly savingRoles = signal(false);
  protected readonly busy = signal<AccountAction | null>(null);
  protected readonly newAccount = signal('');
  protected readonly newAccountError = signal<string | null>(null);

  protected readonly viewerIsOwner = computed(
    () => this.me()?.roles.includes('owner') ?? false,
  );

  protected readonly isSelf = computed(() => {
    const account = this.account();
    const me = this.me();
    return !!account && !!me && me.profileId === account.profileId;
  });

  protected readonly isOwnerAccount = computed(
    () => this.account()?.roles.includes('owner') ?? false,
  );

  protected readonly outranked = computed(() => {
    const roles = this.account()?.roles ?? [];
    const protectedAccount = roles.includes('owner') || roles.includes('admin');
    return protectedAccount && !this.viewerIsOwner();
  });

  protected readonly blockedReason = computed(() => {
    if (this.isSelf()) return "You can't change your own account.";
    if (this.outranked()) return 'Only an owner can change an admin account.';
    return null;
  });

  protected readonly canAct = computed(
    () => !!this.account() && !this.blockedReason(),
  );

  protected readonly hasNote = computed(() => !!this.note().trim());

  protected readonly rolesChanged = computed(() => {
    const saved = grantable(this.account()?.roles ?? []);
    const edited = grantable(this.roles());
    return (
      saved.length !== edited.length ||
      saved.some((role, index) => role !== edited[index])
    );
  });

  protected readonly canSaveRoles = computed(
    () => this.canAct() && this.rolesChanged() && this.hasNote(),
  );

  protected readonly canRunAction = computed(
    () => this.canAct() && this.hasNote() && !this.busy(),
  );

  protected readonly footprintLine = computed(() => {
    const footprint = this.account()?.footprint ?? [];
    if (footprint.length === 0) return 'None';
    return footprint
      .map((entry) => `${entry.collection} ${entry.count}`)
      .join(', ');
  });

  constructor() {
    const account = inject(ActivatedRoute).snapshot.queryParamMap.get('account');
    const profileId = account && extractProfileId(account);
    if (!profileId) return;
    this.profile.set(profileId);
    this.load(profileId);
  }

  protected onProfile(value: string): void {
    this.profile.set(value ?? '');
    this.profileError.set(null);
  }

  protected onNewAccount(value: string): void {
    this.newAccount.set(value ?? '');
    this.newAccountError.set(null);
  }

  protected roleChecked(role: GrantableRole): boolean {
    return this.roles().includes(role);
  }

  protected roleDisabled(option: RoleOption): boolean {
    return (
      !this.canAct() ||
      this.savingRoles() ||
      (option.ownerOnly && !this.viewerIsOwner())
    );
  }

  protected setRole(role: GrantableRole, checked: boolean): void {
    this.roles.update((roles) =>
      checked
        ? grantable([...roles, role])
        : roles.filter((existing) => existing !== role),
    );
  }

  protected lookUp(): void {
    const text = this.profile().trim();
    const profileId = extractProfileId(text);
    if (profileId) {
      this.matches.set(null);
      this.load(profileId);
      return;
    }
    if (text.length < 2) {
      this.profileError.set('Enter a name, Discord username or profile link.');
      return;
    }
    this.search(text);
  }

  protected pick(match: AccountMatch): void {
    if (this.looking()) return;
    this.load(match.profileId);
  }

  protected retry(): void {
    this.retryLast?.();
  }

  private search(query: string): void {
    this.retryLast = () => this.search(query);
    this.searching.set(true);
    this.loadError.set(null);
    this.profileError.set(null);
    this.matches.set(null);
    this.account.set(null);
    this.lookedUp.set(null);
    this.admin.searchAccounts(query).subscribe({
      next: ({ accounts }) => {
        this.searching.set(false);
        this.matches.set(accounts);
      },
      error: (error) => {
        this.searching.set(false);
        this.loadError.set(
          apiErrorMessage(error, 'Could not search accounts.'),
        );
      },
    });
  }

  protected saveRoles(): void {
    const account = this.account();
    if (!account || !this.canSaveRoles() || this.savingRoles()) return;
    this.savingRoles.set(true);
    this.admin
      .setAccountRoles(account.profileId, this.roles(), this.note().trim())
      .subscribe({
        next: ({ roles }) => {
          this.savingRoles.set(false);
          this.account.set({ ...account, roles });
          this.roles.set(grantable(roles));
          this.toast.success('Roles saved.');
        },
        error: (error) => {
          this.savingRoles.set(false);
          this.toast.error(apiErrorMessage(error, 'Could not save those roles.'));
        },
      });
  }

  protected async run(action: AccountAction): Promise<void> {
    const account = this.account();
    if (!account || !this.canRunAction()) return;

    let newAccountId: string | null = null;
    if (action === 'transfer') {
      newAccountId = extractProfileId(this.newAccount());
      if (!newAccountId) {
        this.newAccountError.set('Enter a profile link or id.');
        return;
      }
    }

    const { heading, data, fallback } = ACTION_CONFIRM[action];
    if (!(await this.dialogs.confirm(heading, data))) return;

    this.busy.set(action);
    this.request(action, account.profileId, newAccountId).subscribe({
      next: () => {
        this.busy.set(null);
        if (action === 'transfer') this.newAccount.set('');
        this.refresh(account.profileId);
      },
      error: (error) => {
        this.busy.set(null);
        this.toast.error(apiErrorMessage(error, fallback));
      },
    });
  }

  private request(
    action: AccountAction,
    profileId: string,
    newAccountId: string | null,
  ): Observable<unknown> {
    const note = this.note().trim();
    switch (action) {
      case 'reset-name':
        return this.admin.resetDisplayName(profileId, note);
      case 'lock':
        return this.admin.lockAccount(profileId, note);
      case 'unlock':
        return this.admin.unlockAccount(profileId, note);
      case 'transfer':
        return this.admin.transferAccount(newAccountId ?? '', profileId, note);
      case 'undo-transfer':
        return this.admin.undoAccountTransfer(profileId, note);
      case 'undo-merge':
        return this.admin.undoAccountMerge(profileId, note);
    }
  }

  private load(profileId: string): void {
    this.retryLast = () => this.load(profileId);
    this.lookedUp.set(profileId);
    this.looking.set(true);
    this.loadError.set(null);
    this.profileError.set(null);
    this.account.set(null);
    this.admin.describeAccount(profileId).subscribe({
      next: (account) => {
        this.looking.set(false);
        this.show(account);
        this.note.set('');
        this.newAccount.set('');
        this.newAccountError.set(null);
      },
      error: (error) => {
        this.looking.set(false);
        const message = apiErrorMessage(error, 'Could not load that account.');
        if (error instanceof ApiError && error.status === 404) {
          this.profileError.set(message);
        } else {
          this.loadError.set(message);
        }
      },
    });
  }

  private refresh(profileId: string): void {
    this.admin.describeAccount(profileId).subscribe({
      next: (account) => this.show(account),
      error: (error) =>
        this.toast.error(
          apiErrorMessage(error, 'Could not reload that account.'),
        ),
    });
  }

  private show(account: AccountDescription): void {
    this.account.set(account);
    this.roles.set(grantable(account.roles));
  }
}
