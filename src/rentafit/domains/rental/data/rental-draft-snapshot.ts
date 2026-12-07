import { INewRentalContract } from './rental-contract.interface';

export interface RentalDraftSnapshot {
  contract: INewRentalContract;
  customerUuid: string | null;
  customerFound: boolean;
  customerSearchQuery: string;
  contractLookupLegacyId: string;
  contractId: string | null;
  contractLoaded: boolean;
  contractPrintTemplateId: string | null;
  parentContractId: string | null;
  replacedByContractId: string | null;
  autosaveEmployeeId: string | null;
  itemRentalIds: Array<[string, string]>;
  revisionAudit?: string;
}
