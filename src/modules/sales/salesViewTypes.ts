import { CustomerPoRecord, ProjectInvoiceRecord, ProjectInvoiceStatus } from '../../types';
import { ProjectFullHppResult } from '../../utils/sales';

export type EffectiveProjectInvoice = ProjectInvoiceRecord & {
  effectiveStatus: ProjectInvoiceStatus;
};

export interface SalesProfitRow {
  po: CustomerPoRecord;
  contractDpp: number;
  hppInfo: ProjectFullHppResult;
  effectiveHpp: number;
  usingEstimate: boolean;
  grossProfit: number;
  marginPercent: number;
  invoicedTotal: number;
  paidTotal: number;
  paidPct: number;
}

export interface SalesProfitChartItem {
  name: string;
  fullTitle: string;
  Kontrak: number;
  Material: number;
  Reimburse: number;
  Lembur: number;
  Laba: number;
}

export interface ArAgingChartItem {
  name: string;
  Nilai: number;
}
