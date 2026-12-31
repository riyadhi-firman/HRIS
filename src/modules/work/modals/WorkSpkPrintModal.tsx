import React from 'react';
import { Camera, Printer, Settings2, X } from 'lucide-react';
import {
  CompanyProfile,
  Division,
  Employee,
  ToolMaterialItem,
  WorkTask,
} from '../../../types';
import { formatDisplayDateID } from '../../../utils/date';
import { formatSpkNumber } from '../../../utils/spk';
import { parseToolLine, splitToolLines } from '../../../utils/toolUsage';

interface WorkSpkPrintModalProps {
  spkTask: WorkTask;
  workTasks: WorkTask[];
  company: CompanyProfile;
  divisionMap: Map<string, Division>;
  employeeMap: Map<string, Employee>;
  toolsCatalog: ToolMaterialItem[];
  onOpenEvidence: (task: WorkTask) => void;
  onOpenSettings: () => void;
  onPrint: () => void;
  onClose: () => void;
}

export const WorkSpkPrintModal: React.FC<WorkSpkPrintModalProps> = ({
  spkTask,
  workTasks,
  company,
  divisionMap,
  employeeMap,
  toolsCatalog,
  onOpenEvidence,
  onOpenSettings,
  onPrint,
  onClose,
}) => {
  const div = divisionMap.get(spkTask.divisionId);
  const spkNumber = formatSpkNumber(spkTask, workTasks, company);
  const teamMembers = spkTask.assigneeIds
    .map((id) => employeeMap.get(id))
    .filter((e): e is Employee => Boolean(e));
  const toolLines = splitToolLines(spkTask.toolsMaterials).map((line) => {
    const parsed = parseToolLine(line);
    const match = toolsCatalog.find(
      (it) => it.name.trim().toLowerCase() === parsed.name.toLowerCase(),
    );
    return {
      ...parsed,
      type: match?.type ?? '-',
      unit: match?.unit ?? 'Unit',
      code: match?.code ?? '',
    };
  });
  const sig1Title = company.spkSignatory1Title || 'Koordinator / Pemberi Tugas';
  const sig1Name = company.spkSignatory1Name || '................................';
  const sig2Title = company.spkSignatory2Title || 'Perwakilan Tim / Teknisi';
  const sig2Name =
    company.spkSignatory2Name || teamMembers[0]?.name || '................................';
  const sig3Title = company.spkSignatory3Title || 'PIC Pelanggan';
  const sig3Name =
    company.spkSignatory3Name || spkTask.customerPic || '................................';

  return (
    <div className="spk-print-root fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
      <div className="spk-print-sheet flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
          <span className="text-xs font-bold text-slate-800">
            Pratinjau Surat Tugas / SPK
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenEvidence(spkTask)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" />
              Foto &amp; TTD
              {((spkTask.evidencePhotos?.length ?? 0) > 0 ||
                spkTask.techSignatureDataUrl ||
                spkTask.customerSignatureDataUrl) && (
                <span className="rounded bg-[#163A6C]/10 px-1 font-mono text-[10px] font-bold text-[#163A6C] tabular-nums">
                  {(spkTask.evidencePhotos?.length ?? 0) +
                    (spkTask.techSignatureDataUrl ? 1 : 0) +
                    (spkTask.customerSignatureDataUrl ? 1 : 0)}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Atur Kop &amp; SPK
            </button>
            <button
              type="button"
              onClick={onPrint}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#163A6C] px-3 text-xs font-semibold text-white hover:bg-[#0F2A50] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak / Simpan PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs text-black">
          <div className="flex items-center gap-4 border-b-2 border-black pb-3">
            {company.logoDataUrl && (
              <img
                src={company.logoDataUrl}
                alt={company.name}
                className="h-16 w-16 shrink-0 object-contain"
              />
            )}
            <div className={`flex-1 ${company.logoDataUrl ? 'text-left' : 'text-center'}`}>
              <p className="text-xs font-bold uppercase tracking-widest text-slate-800">
                {company.name || 'PERUSAHAAN'}
              </p>
              {company.address && (
                <p className="mt-0.5 text-[10px] text-slate-600 break-words">
                  {company.address}
                </p>
              )}
              <h2 className="mt-1 text-lg font-extrabold tracking-wide text-black">
                SURAT PERINTAH KERJA (SPK)
              </h2>
              <p className="mt-0.5 font-mono text-[11px] font-semibold text-slate-700">
                No. {spkNumber}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded border border-black p-3">
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                Detail Pekerjaan
              </p>
              <table className="w-full text-xs">
                <tbody>
                  <tr>
                    <td className="w-28 py-0.5 font-semibold text-slate-700">Tanggal</td>
                    <td className="py-0.5">: {formatDisplayDateID(spkTask.date)}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 font-semibold text-slate-700">Kategori</td>
                    <td className="py-0.5">: {spkTask.category || '-'}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 font-semibold text-slate-700">Pekerjaan</td>
                    <td className="py-0.5 font-bold">: {spkTask.title}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 font-semibold text-slate-700">Divisi</td>
                    <td className="py-0.5">: {div ? `${div.code} - ${div.name}` : '-'}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 font-semibold text-slate-700">Prioritas / Status</td>
                    <td className="py-0.5">
                      : {spkTask.priority} / {spkTask.status}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="rounded border border-black p-3">
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                Data Pelanggan
              </p>
              <table className="w-full text-xs">
                <tbody>
                  <tr>
                    <td className="w-24 py-0.5 font-semibold text-slate-700">Nama</td>
                    <td className="py-0.5 font-bold">: {spkTask.customerName || '-'}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 font-semibold text-slate-700">PIC</td>
                    <td className="py-0.5">: {spkTask.customerPic || '-'}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 font-semibold text-slate-700">Alamat</td>
                    <td className="py-0.5 break-words">: {spkTask.customerAddress || '-'}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 font-semibold text-slate-700">Layanan</td>
                    <td className="py-0.5 break-words">: {spkTask.customerService || '-'}</td>
                  </tr>
                  {spkTask.customerMapsUrl && (
                    <tr>
                      <td className="py-0.5 font-semibold text-slate-700">Maps</td>
                      <td className="py-0.5 break-all">: {spkTask.customerMapsUrl}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-black">
              Tim / Personel Bertugas
            </p>
            <table className="w-full border-collapse border border-black text-xs">
              <thead>
                <tr className="bg-slate-100 text-center text-[10px] font-bold uppercase">
                  <th className="w-10 border border-black px-2 py-1.5">No</th>
                  <th className="border border-black px-2.5 py-1.5">Nama Karyawan</th>
                  <th className="w-28 border border-black px-2 py-1.5">NIK</th>
                  <th className="border border-black px-2.5 py-1.5">Jabatan</th>
                </tr>
              </thead>
              <tbody>
                {teamMembers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="border border-black px-2 py-3 text-center text-slate-500">
                      Belum ada tim ditugaskan
                    </td>
                  </tr>
                ) : (
                  teamMembers.map((emp, i) => (
                    <tr key={emp.id} className="align-middle">
                      <td className="border border-black px-2 py-1.5 text-center font-mono">
                        {i + 1}
                      </td>
                      <td className="border border-black px-2.5 py-1.5 font-semibold">
                        {emp.name}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-center font-mono text-[11px]">
                        {emp.nik || '-'}
                      </td>
                      <td className="border border-black px-2.5 py-1.5">
                        {emp.position || '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-black">
              Daftar Tool &amp; Material
            </p>
            <table className="w-full border-collapse border border-black text-xs">
              <thead>
                <tr className="bg-slate-100 text-center text-[10px] font-bold uppercase">
                  <th className="w-10 border border-black px-2 py-1.5">No</th>
                  <th className="border border-black px-2.5 py-1.5">Nama Tool / Material</th>
                  <th className="w-24 border border-black px-2 py-1.5">Jenis</th>
                  <th className="w-24 border border-black px-2 py-1.5">Jumlah</th>
                </tr>
              </thead>
              <tbody>
                {toolLines.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="border border-black px-2 py-3 text-center text-slate-500">
                      Tidak ada tool / material tercatat
                    </td>
                  </tr>
                ) : (
                  toolLines.map((tl, i) => (
                    <tr key={`${tl.name}-${i}`} className="align-middle">
                      <td className="border border-black px-2 py-1.5 text-center font-mono">
                        {i + 1}
                      </td>
                      <td className="border border-black px-2.5 py-1.5 font-semibold">
                        {tl.code ? `${tl.code} — ` : ''}
                        {tl.name}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-center">
                        {tl.type}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-center font-mono tabular-nums">
                        {tl.qty} {tl.unit}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="rounded border border-black p-3">
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-600">
              Catatan / Hasil Pekerjaan
            </p>
            <p className="min-h-[36px] whitespace-pre-wrap leading-relaxed text-slate-900">
              {spkTask.notes || '-'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 text-center text-[11px]">
            <div>
              <p className="font-semibold">{sig1Title}</p>
              <div className="mt-14 border-b border-black" />
              <p className="mt-1 text-slate-600">( {sig1Name} )</p>
            </div>
            <div>
              <p className="font-semibold">{sig2Title}</p>
              {spkTask.techSignatureDataUrl ? (
                <div className="mt-1 flex h-14 items-end justify-center border-b border-black pb-0.5">
                  <img
                    src={spkTask.techSignatureDataUrl}
                    alt="Tanda tangan teknisi"
                    className="max-h-12 max-w-full object-contain"
                  />
                </div>
              ) : (
                <div className="mt-14 border-b border-black" />
              )}
              <p className="mt-1 text-slate-600">( {sig2Name} )</p>
            </div>
            <div>
              <p className="font-semibold">{sig3Title}</p>
              {spkTask.customerSignatureDataUrl ? (
                <div className="mt-1 flex h-14 items-end justify-center border-b border-black pb-0.5">
                  <img
                    src={spkTask.customerSignatureDataUrl}
                    alt="Tanda tangan PIC pelanggan"
                    className="max-h-12 max-w-full object-contain"
                  />
                </div>
              ) : (
                <div className="mt-14 border-b border-black" />
              )}
              <p className="mt-1 text-slate-600">( {sig3Name} )</p>
            </div>
          </div>

          {spkTask.signedAt && (
            <p className="text-right text-[10px] text-slate-500">
              Diperbarui tanda tangan/bukti:{' '}
              {new Date(spkTask.signedAt).toLocaleString('id-ID', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </p>
          )}

          {(spkTask.evidencePhotos?.length ?? 0) > 0 && (
            <div className="border-t border-slate-300 pt-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-black">
                Lampiran Foto Bukti Lapangan ({spkTask.evidencePhotos?.length ?? 0})
              </p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {(spkTask.evidencePhotos ?? []).map((photo) => (
                  <figure
                    key={photo.id}
                    className="overflow-hidden rounded border border-slate-300 bg-slate-50 break-inside-avoid"
                  >
                    <img
                      src={photo.dataUrl}
                      alt={photo.caption || `Foto ${photo.label}`}
                      className="h-28 w-full object-cover"
                    />
                    <figcaption className="border-t border-slate-200 px-2 py-1 text-[10px]">
                      <span className="font-bold uppercase text-slate-800">
                        {photo.label}
                      </span>
                      {photo.caption && (
                        <span className="block truncate text-slate-600">
                          {photo.caption}
                        </span>
                      )}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          )}

          {company.spkFooterNote && (
            <p className="border-t border-slate-300 pt-2 text-center text-[10px] italic text-slate-600">
              {company.spkFooterNote}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
