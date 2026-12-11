import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Table, Badge } from 'reactstrap';
import useAxios from '../../hooks/useAxios';
import rupiah from '../../utils/rupiah';

const WARNA_STATUS = { submit: 'warning', progress: 'info', done: 'success', reject: 'danger' };
const LABEL_STATUS = { submit: 'Diajukan', progress: 'Diproses', done: 'Selesai', reject: 'Ditolak' };

const tanggal = (t) =>
  t
    ? new Date(t).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '-';

// Riwayat satu asset: log aktivitas (siapa mengubah apa) dan riwayat servis beserta total biayanya
const RiwayatAsset = ({ assetId, versi }) => {
  const api = useAxios();
  const [data, setData] = useState(null);
  const [galat, setGalat] = useState('');

  useEffect(() => {
    setGalat('');
    api
      .get(`dapi/inven/${assetId}/riwayat`)
      .then((res) => setData(res.data.data))
      .catch((err) => setGalat(err?.response?.data?.message || err.message));
  }, [assetId, versi]);

  if (galat) return <div className="text-danger">{galat}</div>;
  if (!data) return <div className="aset-catatan">Memuat riwayat</div>;

  return (
    <>
      <h5 className="aset-judul-bagian">Riwayat Servis</h5>
      <div className="mb-2">
        Total biaya servis selesai: <strong>{rupiah(data.total_biaya)}</strong>
      </div>
      <div className="table-responsive">
        <Table size="sm" bordered>
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Nomor Unit</th>
              <th>Keluhan</th>
              <th>Diajukan Oleh</th>
              <th>Status</th>
              <th className="text-end">Biaya</th>
            </tr>
          </thead>
          <tbody>
            {data.servis.length === 0 && (
              <tr>
                <td colSpan={6} className="text-muted text-center">
                  Belum ada servis
                </td>
              </tr>
            )}
            {data.servis.map((s) => (
              <tr key={s.id}>
                <td>{tanggal(s.waktu)}</td>
                <td>{s.nomor}</td>
                <td>{s.keluhan}</td>
                <td>{s.diajukan_oleh}</td>
                <td>
                  <Badge color={WARNA_STATUS[s.status] || 'secondary'}>{LABEL_STATUS[s.status] || s.status}</Badge>
                </td>
                <td className="text-end">{s.status === 'done' ? rupiah(s.biaya || 0) : '-'}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>

      <h5 className="aset-judul-bagian">Riwayat Perubahan</h5>
      <div className="table-responsive">
        <Table size="sm" bordered>
          <thead>
            <tr>
              <th style={{ width: 180 }}>Waktu</th>
              <th style={{ width: 200 }}>Oleh</th>
              <th>Aktivitas</th>
            </tr>
          </thead>
          <tbody>
            {data.log.length === 0 && (
              <tr>
                <td colSpan={3} className="text-muted text-center">
                  Belum ada catatan
                </td>
              </tr>
            )}
            {data.log.map((l) => (
              <tr key={l.id}>
                <td>{tanggal(l.waktu)}</td>
                <td>{l.oleh}</td>
                <td>{l.aktivitas}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </>
  );
};

RiwayatAsset.propTypes = {
  assetId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  versi: PropTypes.number,
};

export default RiwayatAsset;
