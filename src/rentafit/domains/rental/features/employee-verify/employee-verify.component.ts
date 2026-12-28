import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { EmployeeService } from '../../../admin/service/employee.service';
import { AuthService, StoredOperatorSession } from '../../../auth/services/auth.service';

export interface EmployeeConfirmedEvent {
  employeeId: string;
  employeeName: string;
  initials?: string;
  role?: string;
  session?: StoredOperatorSession;
}

export interface EmployeePinOnly {
  employeeId?: string;
  name: string;
  initials: string;
}

/**
 * 'login'  = usuário+senha — login real que autentica alguém no terminal;
 * 'pin'    = operador fixo + apenas PIN (ação sensível do operador corrente);
 * 'target' = operador fixo exibido + sigla+PIN que devem ser DELE (troca).
 */
export type EmployeeVerifyMode = 'login' | 'pin' | 'target';

@Component({
  selector: 'rentafit-employee-verify',
  imports: [FormsModule],
  templateUrl: './employee-verify.component.html',
  styleUrl: './employee-verify.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeVerifyComponent implements AfterViewInit {
  readonly title = input('Identificar Usuário');
  readonly mode = input<EmployeeVerifyMode>('pin');
  /** Operador fixo nos modos 'pin'/'target'. */
  readonly employee = input<EmployeePinOnly | null>(null);
  /** Roles permitidas ao validar iniciais + PIN (ex.: ['ADMIN', 'MANAGER']). */
  readonly allowedRoles = input<string[]>([]);

  readonly confirmed = output<EmployeeConfirmedEvent>();
  readonly cancelled = output<void>();

  private readonly initialsInput = viewChild<ElementRef<HTMLInputElement>>('initialsInput');
  private readonly pinInput = viewChild<ElementRef<HTMLInputElement>>('pinInput');
  private readonly usernameInput = viewChild<ElementRef<HTMLInputElement>>('usernameInput');

  private readonly employeeService = inject(EmployeeService);
  private readonly authService = inject(AuthService);

  protected readonly username = signal('');
  protected readonly password = signal('');
  protected readonly initials = signal('');
  protected readonly pin = signal('');
  protected readonly isLoading = signal(false);
  protected readonly error = signal('');
  /** No modo 'pin' o usuário pode desistir e autenticar outra pessoa (login). */
  protected readonly switchedToLogin = signal(false);

  protected readonly effectiveMode = computed<EmployeeVerifyMode>(() =>
    this.switchedToLogin() ? 'login' : this.mode(),
  );
  protected readonly isLogin = computed(() => this.effectiveMode() === 'login');
  protected readonly isPinOnly = computed(() => this.effectiveMode() === 'pin');
  protected readonly isTarget = computed(() => this.effectiveMode() === 'target');
  protected readonly showOperatorChip = computed(() => !this.isLogin() && this.employee() != null);

  ngAfterViewInit(): void {
    setTimeout(() => {
      this.reset();
      this.focusFirstField();
    }, 0);
  }

  /** Sai do modo PIN-only e abre o login de outra pessoa (usuário+senha). */
  protected switchEmployee(): void {
    this.switchedToLogin.set(true);
    this.reset();
    setTimeout(() => this.usernameInput()?.nativeElement.focus(), 0);
  }

  protected confirm(): void {
    this.error.set('');
    if (this.isLogin()) {
      this.confirmLogin();
      return;
    }
    if (this.isTarget() && !this.initials().trim()) {
      this.error.set('Informe a sigla do usuário.');
      return;
    }
    if (!this.pin()) {
      this.error.set('Informe o PIN.');
      return;
    }

    this.isLoading.set(true);
    const initials = this.isPinOnly()
      ? this.employee()!.initials
      : this.initials().trim().toUpperCase();

    this.employeeService
      .checkInitials(initials, this.pin())
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: employee => {
          const expectedEmployeeId = this.employee()?.employeeId;
          if (this.isTarget() && expectedEmployeeId && employee.id !== expectedEmployeeId) {
            this.error.set('Credenciais não pertencem ao usuário selecionado.');
            return;
          }
          const allowedRoles = this.allowedRoles();
          if (allowedRoles.length > 0 && (!employee.role || !allowedRoles.includes(employee.role))) {
            this.error.set('Acesso permitido apenas para Gerente ou Administrador.');
            return;
          }
          this.emit(employee);
        },
        error: (err: unknown) => {
          this.error.set(err instanceof Error ? err.message : 'Credenciais inválidas.');
        },
      });
  }

  protected cancel(): void {
    this.reset();
    this.cancelled.emit();
  }

  private confirmLogin(): void {
    if (!this.username().trim() || !this.password()) {
      this.error.set('Informe usuário e senha.');
      return;
    }
    this.isLoading.set(true);
    this.authService
      .loginOperator(this.username().trim(), this.password())
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: session => {
          this.confirmed.emit({
            employeeId: session.user.id,
            employeeName: session.user.name ?? session.user.username,
            initials: session.initials,
            session,
          });
          this.reset();
        },
        error: (err: unknown) => {
          this.error.set(err instanceof Error ? err.message : 'Credenciais inválidas.');
        },
      });
  }

  private emit(employee: { id: string; name?: string; initials?: string; role?: string }): void {
    this.confirmed.emit({
      employeeId: employee.id,
      employeeName: employee.name ?? '',
      initials: employee.initials,
      role: employee.role,
    });
    this.reset();
  }

  private focusFirstField(): void {
    if (this.isLogin()) {
      this.usernameInput()?.nativeElement.focus();
    } else if (this.isPinOnly()) {
      this.pinInput()?.nativeElement.focus();
    } else {
      this.initialsInput()?.nativeElement.focus();
    }
  }

  private reset(): void {
    this.username.set('');
    this.password.set('');
    this.initials.set('');
    this.pin.set('');
    this.error.set('');
  }
}
