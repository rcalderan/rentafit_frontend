import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IEmployeeCheckResponse } from '../../../admin/data/employee.interface';
import { EmployeeService } from '../../../admin/service/employee.service';
import { AuthService } from '../../../auth/services/auth.service';
import { EmployeeVerifyComponent } from './employee-verify.component';

@Component({
  imports: [EmployeeVerifyComponent],
  template: `
    <rentafit-employee-verify
      title="Acesso ao Financeiro (Sigla + PIN)"
      mode="target"
      [employee]="null"
      [allowedRoles]="['ADMIN', 'MANAGER']"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class EmployeeVerifyOnPushHostComponent {}

class FakeEmployeeService {
  readonly checkInitials = vi.fn();
}

class FakeAuthService {}

describe('EmployeeVerifyComponent', () => {
  let fixture: ComponentFixture<EmployeeVerifyOnPushHostComponent>;
  let employeeService: FakeEmployeeService;

  beforeEach(async () => {
    employeeService = new FakeEmployeeService();

    await TestBed.configureTestingModule({
      imports: [EmployeeVerifyOnPushHostComponent],
      providers: [
        { provide: EmployeeService, useValue: employeeService },
        { provide: AuthService, useClass: FakeAuthService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EmployeeVerifyOnPushHostComponent);
    fixture.detectChanges();
  });

  it('destrava o modal e exibe erro quando a verificação de PIN falha dentro de um pai OnPush', () => {
    const pendingCheck = new Subject<IEmployeeCheckResponse>();
    employeeService.checkInitials.mockReturnValue(pendingCheck.asObservable());

    const root = fixture.nativeElement as HTMLElement;
    const initialsInput = root.querySelector<HTMLInputElement>('#ev-initials');
    const pinInput = root.querySelector<HTMLInputElement>('#ev-pin');
    expect(initialsInput).toBeTruthy();
    expect(pinInput).toBeTruthy();

    initialsInput!.value = 'RI';
    initialsInput!.dispatchEvent(new Event('input'));
    pinInput!.value = '0000';
    pinInput!.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const confirmButton = Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(
      button => button.textContent?.includes('Confirmar'),
    );
    expect(confirmButton).toBeTruthy();

    confirmButton!.click();
    fixture.detectChanges();
    expect(confirmButton!.disabled).toBe(true);
    expect(confirmButton!.textContent).toContain('Verificando');

    pendingCheck.error(new Error('Credenciais inválidas. Verifique as iniciais e o PIN.'));
    fixture.detectChanges();

    expect(confirmButton!.disabled).toBe(false);
    expect(confirmButton!.textContent).toContain('Confirmar');
    expect(root.textContent).toContain('Credenciais inválidas. Verifique as iniciais e o PIN.');
  });
});
