import {
  CustomerItem,
  CustomerPoRecord,
  CustomerSegment,
  CustomerStatus,
  ProjectInvoiceRecord,
  WorkTask,
} from '../../types';

export const CUSTOMER_SEGMENTS: CustomerSegment[] = [
  'Corporate',
  'ISP / Reseller',
  'Pemerintahan',
  'Pendidikan',
  'UMKM',
  'Residensial',
];

export const CUSTOMER_STATUSES: CustomerStatus[] = [
  'Aktif',
  'Prospek',
  'Suspend',
  'Nonaktif',
];

export const STATUS_BADGE_STYLE: Record<CustomerStatus, string> = {
  Aktif: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Prospek: 'border-blue-200 bg-blue-50 text-blue-700',
  Suspend: 'border-amber-200 bg-amber-50 text-amber-800',
  Nonaktif: 'border-slate-200 bg-slate-100 text-slate-600',
};

export const PAYMENT_TERMS_SUGGESTIONS = [
  'Pra-bayar',
  'COD',
  'NET 7',
  'NET 14',
  'NET 30',
  'NET 45',
];

export interface UnifiedCustomer {
  key: string;
  catalogItem: CustomerItem | null;
  code: string;
  name: string;
  segment?: CustomerSegment;
  status: CustomerStatus;
  primaryPic: string;
  pics: string[];
  phone: string;
  email: string;
  picFinance: string;
  primaryAddress: string;
  addresses: string[];
  city: string;
  mapsUrl: string;
  services: string[];
  bandwidth: string;
  contractNumber: string;
  contractEndDate: string;
  daysUntilContractEnd: number | null;
  monthlyFee: number | null;
  paymentTerms: string;
  npwp: string;
  billingAddress: string;
  notes: string;
  isIncomplete: boolean;
  tasks: WorkTask[];
  pos: CustomerPoRecord[];
  invoices: ProjectInvoiceRecord[];
  totalPoValue: number;
  unpaidInvoiceAmount: number;
  installedSerials: Array<{ serialNumber: string; source: string; date: string; itemName?: string }>;
  latestDate: string;
  latestTitle: string;
  completedCount: number;
  activeCount: number;
}

export interface CustomerFormState {
  code: string;
  name: string;
  segment: CustomerSegment | '';
  status: CustomerStatus;
  pic: string;
  phone: string;
  email: string;
  picFinance: string;
  address: string;
  city: string;
  mapsUrl: string;
  service: string;
  bandwidth: string;
  contractNumber: string;
  contractEndDate: string;
  monthlyFee: string;
  paymentTerms: string;
  npwp: string;
  billingAddress: string;
  notes: string;
}

export const EMPTY_CUSTOMER_FORM: CustomerFormState = {
  code: '',
  name: '',
  segment: '',
  status: 'Aktif',
  pic: '',
  phone: '',
  email: '',
  picFinance: '',
  address: '',
  city: '',
  mapsUrl: '',
  service: '',
  bandwidth: '',
  contractNumber: '',
  contractEndDate: '',
  monthlyFee: '',
  paymentTerms: '',
  npwp: '',
  billingAddress: '',
  notes: '',
};

export function splitVerticalValues(raw: string): string[] {
  return raw
    .split(/[\r\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function suggestNextCustomerCode(existing: CustomerItem[]): string {
  let maxNum = 0;
  for (const c of existing) {
    const m = (c.code ?? '').match(/(\d+)$/);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `CUST-${String(maxNum + 1).padStart(3, '0')}`;
}
