import React, { useCallback, useEffect, useRef, useState } from 'react';
import dayjs from 'dayjs';
import PropTypes from 'prop-types';
import MaterialIcon from '@material/react-material-icon';
import useAxios from '../../hooks/useAxios';
import { hitungKurs } from './dokumenKeuangan';

const fmt = (n, d = 2) => Number(n || 0).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });

// Panel kurs BI di lembar proses KeuanganSppd untuk SPPD luar negeri yang kursnya belum ditetapkan lewat voucher.
// Menampilkan kurs transaksi BI hari ini sebagai referensi (belum diverifikasi); tombol Refresh mengambil ulang dari BI.
// Angka yang berlaku adalah kurs pada tanggal voucher yang diset Keuangan saat voucher diunduh.
const KursBiProses = ({ ringkasan }) => {
  const api = useAxios();
  const [kurs, setKurs] = useState(null);
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState('');
  const hidup = useRef(true);

  const muat = useCallback(
    (segarkan) => {
      setMemuat(true);
      setGalat('');
      api
        .get(`dapi/sppd/kurs?tanggal=${dayjs().format('YYYY-MM-DD')}${segarkan ? '&refresh=1' : ''}`, { timeout: 420000 })
        .then((res) => {
          if (hidup.current) setKurs(res.data.data);
        })
        .catch((err) => {
          if (hidup.current) setGalat(err?.response?.data?.message || 'Kurs BI tidak dapat diambil. Coba lagi.');
        })
        .finally(() => {
          if (hidup.current) setMemuat(false);
        });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    hidup.current = true;
    muat(false);

    return () => {
      hidup.current = false;
    };
  }, [muat]);

  const hk = hitungKurs(ringkasan, kurs);

  return (
    <div className="lp-kosong" style={{ marginBottom: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <strong>Kurs transaksi BI</strong>
        <button type="button" className="lp-unduh lp-unduh-kecil" onClick={() => muat(true)} disabled={memuat}>
          <MaterialIcon icon={memuat ? 'hourglass_top' : 'refresh'} />
          {memuat ? 'Mengambil...' : 'Refresh kurs BI'}
        </button>
      </div>
      {memuat ? <div>Mengambil kurs dari situs BI... (bisa sampai 1-2 menit)</div> : null}
      {galat ? <div>{galat}</div> : null}
      {kurs && !memuat ? (
        <div style={{ fontSize: '0.85rem' }}>
          Kurs BI {dayjs(kurs.tanggal_kurs).format('DD/MM/YYYY')}
          {kurs.cadangan ? ' (kurs tersimpan, BI tidak dapat dihubungi)' : ''}: jual Rp {fmt(kurs.jual)}, beli Rp {fmt(kurs.beli)}, tengah Rp {fmt(kurs.tengah)}
          {hk ? (
            <div>
              Referensi uang muka: USD {fmt(ringkasan.luarNegeri.usd)} x Rp {fmt(kurs.tengah)}
              {hk.dalamNegeri > 0 ? ` + Rp ${fmt(hk.dalamNegeri, 0)} (hotel / dalam negeri)` : ''} = <strong>Rp {fmt(hk.total, 0)}</strong>
            </div>
          ) : null}
          {kurs.cadangan && kurs.alasan ? <div style={{ color: '#b91c1c' }}>Refresh gagal: {kurs.alasan}.</div> : null}
          <div>Hanya referensi. Kurs yang berlaku ditetapkan saat voucher diunduh, sesuai tanggal voucher yang Anda pilih.</div>
        </div>
      ) : null}
    </div>
  );
};

KursBiProses.propTypes = {
  ringkasan: PropTypes.shape({
    luarNegeri: PropTypes.shape({ usd: PropTypes.number, totalDalamNegeri: PropTypes.number }),
  }).isRequired,
};

export default KursBiProses;
