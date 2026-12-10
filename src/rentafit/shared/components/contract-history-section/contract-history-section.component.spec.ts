import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { IRentalContractSummaryResponse } from '../../../domains/rental/data/rental-contract-response.interface';
import { TabService } from '../../services/tab.service';
import { ContractHistorySectionComponent } from './contract-history-section.component';

function buildContract(
  overrides: Partial<IRentalContractSummaryResponse> = {},
): IRentalContractSummaryResponse {
  return {
    id: 'ctr-1',
    legacyId: '260110-1',
    contractType: 0,
    status: 'SIGNED',
    statusDescription: 'Assinado',
    customerId: 'cust-1',
    customerName: 'Maria Souza',
    eventDate: '2026-05-10',
    pickupDate: '2026-05-08',
    returnDate: '2026-05-12',
    returned: false,
    totalValue: 450,
    paidValue: 200,
    createdAt: '2026-01-10T10:00:00Z',
    ...overrides,
  };
}

describe('ContractHistorySectionComponent', () => {
  let tabServiceMock: { open: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    tabServiceMock = { open: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ContractHistorySectionComponent],
      providers: [{ provide: TabService, useValue: tabServiceMock }],
    }).compileComponents();
  });

  it('inicia recolhido (hidden) e emite expandRequested ao expandir', () => {
    const fixture = TestBed.createComponent(ContractHistorySectionComponent);
    fixture.componentRef.setInput('entityKey', 'cust-1');
    fixture.componentRef.setInput('contracts', []);
    const expandSpy = vi.fn();
    fixture.componentInstance.expandRequested.subscribe(expandSpy);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#contract-history-panel')).toBeNull();

    const toggleBtn: HTMLButtonElement = fixture.nativeElement.querySelector('.history-toggle');
    toggleBtn.click();
    fixture.detectChanges();

    expect(expandSpy).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('#contract-history-panel')).not.toBeNull();
  });

  it('ordena contratos em ordem decrescente de data do evento e filtra por status SIGNED', () => {
    const older = buildContract({
      id: 'ctr-old',
      legacyId: '260101-1',
      status: 'CLOSED',
      statusDescription: 'Concluído',
      eventDate: '2026-02-01',
    });
    const newerSigned = buildContract({
      id: 'ctr-new',
      legacyId: '260501-1',
      status: 'SIGNED',
      statusDescription: 'Assinado',
      eventDate: '2026-08-15',
    });

    const fixture = TestBed.createComponent(ContractHistorySectionComponent);
    fixture.componentRef.setInput('entityKey', 'cust-1');
    fixture.componentRef.setInput('contracts', [older, newerSigned]);
    fixture.detectChanges();

    fixture.componentInstance.toggleExpanded();
    fixture.detectChanges();

    const codesAll = Array.from<HTMLElement>(
      fixture.nativeElement.querySelectorAll('tbody .legacy-code'),
    ).map((el) => el.textContent?.trim());
    expect(codesAll).toEqual(['260501-1', '260101-1']);

    fixture.componentInstance.selectStatus('SIGNED');
    fixture.detectChanges();

    const codesSigned = Array.from<HTMLElement>(
      fixture.nativeElement.querySelectorAll('tbody .legacy-code'),
    ).map((el) => el.textContent?.trim());
    expect(codesSigned).toEqual(['260501-1']);
  });

  it('abre uma aba do contrato ao clicar no link Abrir', () => {
    const contract = buildContract({ id: 'ctr-99', legacyId: '260909-3' });
    const fixture = TestBed.createComponent(ContractHistorySectionComponent);
    fixture.componentRef.setInput('entityKey', 'cust-1');
    fixture.componentRef.setInput('contracts', [contract]);
    fixture.detectChanges();

    fixture.componentInstance.toggleExpanded();
    fixture.detectChanges();

    const openLink: HTMLAnchorElement = fixture.nativeElement.querySelector('.open-contract-link');
    openLink.click();

    expect(tabServiceMock.open).toHaveBeenCalledWith(
      '/rental/new',
      'Contrato 260909-3',
      'rental',
      'ctr-99',
      { id: 'ctr-99' },
    );
  });

  it('reseta estado expandido e filtro ao alterar entityKey', () => {
    const fixture = TestBed.createComponent(ContractHistorySectionComponent);
    fixture.componentRef.setInput('entityKey', 'cust-1');
    fixture.componentRef.setInput('contracts', [buildContract()]);
    fixture.detectChanges();

    fixture.componentInstance.toggleExpanded();
    fixture.componentInstance.selectStatus('SIGNED');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#contract-history-panel')).not.toBeNull();

    fixture.componentRef.setInput('entityKey', 'cust-2');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#contract-history-panel')).toBeNull();
  });

  it('exibe totalElements no badge e emite loadMoreRequested ao clicar em Carregar mais', () => {
    const loadMoreSpy = vi.fn();
    const fixture = TestBed.createComponent(ContractHistorySectionComponent);
    fixture.componentRef.setInput('entityKey', 'cust-6');
    fixture.componentRef.setInput('contracts', [buildContract()]);
    fixture.componentRef.setInput('totalElements', 193);
    fixture.componentRef.setInput('hasMore', true);
    fixture.componentInstance.loadMoreRequested.subscribe(loadMoreSpy);
    fixture.detectChanges();

    fixture.componentInstance.toggleExpanded();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.count-pill')?.textContent?.trim()).toBe('193');
    const loadMoreBtn: HTMLButtonElement = fixture.nativeElement.querySelector('.btn-load-more');
    expect(loadMoreBtn).not.toBeNull();
    loadMoreBtn.click();
    expect(loadMoreSpy).toHaveBeenCalledTimes(1);
  });
});
