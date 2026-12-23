import { useMemo } from 'react';
import {
  matchesWilayahCode,
  normalizeWilayahLabel,
  useWilayahRepository,
} from '../utils/wilayahRepository';

interface WilayahSelectFieldsProps {
  dusun: string;
  rw: string;
  rt: string;
  onChange: (next: { dusun: string; rw: string; rt: string }) => void;
  dusunRequired?: boolean;
  inputClassName?: string;
  labelClassName?: string;
}

export function WilayahSelectFields({
  dusun,
  rw,
  rt,
  onChange,
  dusunRequired = true,
  inputClassName = 'w-full border border-[#d2d6de] bg-white px-2.5 py-1.5',
  labelClassName = 'mb-1 block font-bold',
}: WilayahSelectFieldsProps) {
  const { dusunList } = useWilayahRepository();

  const selectedDusunObj = useMemo(
    () =>
      dusunList.find((d) => normalizeWilayahLabel(d.nama) === normalizeWilayahLabel(dusun)) ?? null,
    [dusunList, dusun]
  );

  const rwOptions = selectedDusunObj?.rws ?? [];

  const selectedRwObj = useMemo(
    () => rwOptions.find((r) => matchesWilayahCode(r.nama, rw)) ?? null,
    [rwOptions, rw]
  );

  const rtOptions = selectedRwObj?.rts ?? [];

  const isLegacyDusun = Boolean(dusun && !selectedDusunObj);
  const isLegacyRw = Boolean(rw && selectedDusunObj && !selectedRwObj);
  const isLegacyRt = Boolean(
    rt && selectedRwObj && !rtOptions.some((item) => matchesWilayahCode(item.nama, rt))
  );

  return (
    <>
      <div>
        <label className={labelClassName}>
          Dusun{dusunRequired ? ' *' : ''}
        </label>
        <select
          required={dusunRequired}
          value={selectedDusunObj ? selectedDusunObj.nama : dusun}
          onChange={(e) => {
            const nextDusunName = e.target.value;
            const dObj = dusunList.find((d) => d.nama === nextDusunName);
            const firstRw = dObj?.rws[0];
            const firstRt = firstRw?.rts[0];
            onChange({
              dusun: nextDusunName,
              rw: firstRw?.nama ?? '',
              rt: firstRt?.nama ?? '',
            });
          }}
          className={inputClassName}
        >
          <option value="">-- Pilih Dusun --</option>
          {dusunList.map((d) => (
            <option key={d.id} value={d.nama}>
              {d.nama}
            </option>
          ))}
          {isLegacyDusun && (
            <option value={dusun}>{dusun} (belum terdaftar di master)</option>
          )}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={labelClassName}>RW</label>
          <select
            value={selectedRwObj ? selectedRwObj.nama : rw}
            disabled={!selectedDusunObj || (rwOptions.length === 0 && !isLegacyRw)}
            onChange={(e) => {
              const nextRwName = e.target.value;
              const rObj = rwOptions.find((r) => r.nama === nextRwName);
              onChange({
                dusun: selectedDusunObj ? selectedDusunObj.nama : dusun,
                rw: nextRwName,
                rt: rObj?.rts[0]?.nama ?? '',
              });
            }}
            className={`${inputClassName} font-mono disabled:bg-slate-100 disabled:text-slate-500`}
          >
            <option value="">{rwOptions.length === 0 ? 'Belum ada RW' : '-- RW --'}</option>
            {rwOptions.map((r) => (
              <option key={r.id} value={r.nama}>
                {r.nama}
              </option>
            ))}
            {isLegacyRw && <option value={rw}>{rw} (lama)</option>}
          </select>
        </div>

        <div>
          <label className={labelClassName}>RT</label>
          <select
            value={
              rtOptions.find((item) => matchesWilayahCode(item.nama, rt))?.nama ?? rt
            }
            disabled={!selectedRwObj || (rtOptions.length === 0 && !isLegacyRt)}
            onChange={(e) => {
              onChange({
                dusun: selectedDusunObj ? selectedDusunObj.nama : dusun,
                rw: selectedRwObj ? selectedRwObj.nama : rw,
                rt: e.target.value,
              });
            }}
            className={`${inputClassName} font-mono disabled:bg-slate-100 disabled:text-slate-500`}
          >
            <option value="">{rtOptions.length === 0 ? 'Belum ada RT' : '-- RT --'}</option>
            {rtOptions.map((item) => (
              <option key={item.id} value={item.nama}>
                {item.nama}
              </option>
            ))}
            {isLegacyRt && <option value={rt}>{rt} (lama)</option>}
          </select>
        </div>
      </div>
    </>
  );
}
