import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { IRentalContractSummaryResponse } from '../../../domains/rental/data/rental-contract-response.interface';
import { TabService } from '../../services/tab.service';
import { formatDateBr } from '../../utils/date-format';

const BRL_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export type ContractHistoryStatusFilter =
  | 'ALL'
  | 'SIGNED'
  | 'FINALIZED'
  | 'CLOSED'
  | 'DRAFT'
  | 'REVISION'
  | 'SUPERSEDED'
  | 'CANCELLED';

interface StatusFilterOption {
  readonly value: ContractHistoryStatusFilter;
  readonly label: string;
  readonly count: number;
}

const STATUS_DEFINITIONS: ReadonlyArray<{
  readonly value: Exclude<ContractHistoryStatusFilter, 'ALL'>;
  readonly label: string;
}> = [
  { value: 'SIGNED', label: 'Assinado' },
  { value: 'FINALIZED', label: 'Contrato fechado' },
  { value: 'CLOSED', label: 'Concluído' },
  { value: 'DRAFT', label: 'Proposta' },
  { value: 'REVISION', label: 'Revisão' },
  { value: 'SUPERSEDED', label: 'Substituído' },
  { value: 'CANCELLED', label: 'Desistência' },
];

function compareContractDatesDesc(
  a: IRentalContractSummaryResponse,
  b: IRentalContractSummaryResponse,
): number {
  const eventDiff = (b.eventDate ?? '').localeCompare(a.eventDate ?? '');
  if (eventDiff !== 0) return eventDiff;
  return (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
}

/**
 * Seção retrátil de histórico de contratos de locação.
 * Inicia oculta (recolhida) e solicita carregamento ao ser expandida.
 *
 * Exemplo de uso:
 * `<rentafit-contract-history-section [entityKey]="customerId" [contracts]="contracts()" (expandRequested)="loadHistory()" />`
 */
@Component({
  selector: 'rentafit-contract-history-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contract-history-section.component.html',
  styleUrl: './contract-history-section.component.css',
})
export class ContractHistorySectionComponent {
  private readonly tabService = inject(TabService);

  readonly entityKey = input.required<string>();
  readonly contracts = input.required<IRentalContractSummaryResponse[]>();
  readonly totalElements = input<number | null>(null);
  readonly hasMore = input<boolean>(false);
  readonly loadingMore = input<boolean>(false);
  readonly loading = input<boolean>(false);
  readonly error = input<string | null>(null);
  readonly showCustomerColumn = input<boolean>(false);
  readonly title = input<string>('Histórico de Contratos');

  readonly expandRequested = output<void>();
  readonly loadMoreRequested = output<void>();

  protected readonly expanded = linkedSignal({
    source: this.entityKey,
    computation: () => false,
  });

  protected readonly selectedStatus = linkedSignal<string, ContractHistoryStatusFilter>({
    source: this.entityKey,
    computation: () => 'ALL',
  });

  protected readonly sortedContracts = computed(() =>
    [...this.contracts()].sort(compareContractDatesDesc),
  );

  protected readonly displayTotalCount = computed(
    () => this.totalElements() ?? this.sortedContracts().length,
  );

  protected readonly statusOptions = computed<StatusFilterOption[]>(() => {
    const all = this.sortedContracts();
    const counts = new Map<string, number>();
    for (const item of all) {
      counts.set(item.status, (counts.get(item.status) ?? 0) + 1);
    }
    return [
      { value: 'ALL', label: 'Todos', count: all.length },
      ...STATUS_DEFINITIONS.map((def) => ({
        value: def.value,
        label: def.label,
        count: counts.get(def.value) ?? 0,
      })),
    ];
  });

  protected readonly filteredContracts = computed(() => {
    const status = this.selectedStatus();
    const all = this.sortedContracts();
    if (status === 'ALL') return all;
    return all.filter((contract) => contract.status === status);
  });

  protected readonly formatDate = formatDateBr;

  protected formatCurrency(value: number | null | undefined): string {
    return BRL_FORMATTER.format(value ?? 0);
  }

  /**
   * Alterna a visibilidade do histórico e dispara o carregamento ao abrir.
   * Exemplo: `component.toggleExpanded()`
   */
  toggleExpanded(): void {
    const next = !this.expanded();
    this.expanded.set(next);
    if (next) {
      this.expandRequested.emit();
    }
  }

  /**
   * Seleciona o filtro de status ativo na listagem.
   * Exemplo: `component.selectStatus('SIGNED')`
   */
  selectStatus(status: ContractHistoryStatusFilter): void {
    this.selectedStatus.set(status);
  }

  /**
   * Abre o contrato selecionado em uma aba dedicada do sistema.
   * Exemplo: `component.openContractTab(contract, event)`
   */
  openContractTab(contract: IRentalContractSummaryResponse, event?: Event): void {
    event?.preventDefault();
    const label = contract.legacyId ? `Contrato ${contract.legacyId}` : 'Contrato';
    this.tabService.open('/rental/new', label, 'rental', contract.id, { id: contract.id });
  }
}
