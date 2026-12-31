import { AppState, Division, Employee, Holiday } from '../types';

export const LEGACY_STORAGE_KEY = 'kelolakerja_hr_roster_v1';
export const STORAGE_KEY = 'kelolakerja_hr_roster_clean_v1';
export const CURRENT_DATA_VERSION = 3;

export const INITIAL_DIVISIONS: Division[] = [];

export const INITIAL_EMPLOYEES: Employee[] = [];

export const INITIAL_HOLIDAYS: Holiday[] = [];

export function createInitialState(): AppState {
  return {
    version: CURRENT_DATA_VERSION,
    company: {
      name: 'Nama Perusahaan',
      unit: '',
      address: '',
      directorName: '',
      directorTitle: 'Direktur / Pimpinan',
      defaultAnnualLeaveQuota: 12,
      logoDataUrl: '',
      spkFormat: '{SEQ}/SPK/{ROMAN}/{YEAR}',
      spkSeqStart: 1,
      spkSignatory1Title: 'Koordinator / Pemberi Tugas',
      spkSignatory1Name: '',
      spkSignatory2Title: 'Perwakilan Tim / Teknisi',
      spkSignatory2Name: '',
      spkSignatory3Title: 'PIC Pelanggan',
      spkSignatory3Name: '',
      spkFooterNote: 'Harap membawa Surat Tugas / SPK ini selama pekerjaan berlangsung.',
    },
    divisions: [],
    employees: [],
    schedules: {},
    holidays: [],
    leaveRequests: [],
    attendance: {},
    workTasks: [],
    toolsMaterialsCatalog: [],
    stockMovements: [],
    customersCatalog: [],
  };
}
