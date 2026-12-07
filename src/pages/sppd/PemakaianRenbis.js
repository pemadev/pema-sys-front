import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import useAxios from '../../hooks/useAxios';
import rupiah from '../../utils/rupiah';
import './PemakaianRenbis.css';

// Penggunaan anggaran (RKAP) renbis yang dipilih SPPD, ditampilkan di layar approval.
// Bar bergradien: sampai 70% hijau, 70-90% kuning, sisa 10% terakhir (90-100%) merah. Gradien dipasang pada seluruh lebar bar dan
// bagian yang belum terpakai ditutup, jadi warna di ujung isian selalu sesuai persentasenya.
// Bagian bergaris = SPPD yang sedang diperiksa (belum termasuk "terpakai").
const persenTeks = (p) => `${Number(p || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`;

// warna angka persentase mengikuti ambang yang sama dengan gradien
const warnaPersen = (p) => {
  if (p >= 90) return 'merah';
  if (p > 70) return 'kuning';

  return 'hijau';
};

const BarisRenbis = ({ r }) => {
  if (!r.rkap || r.persen_setelah === null) {
    return (
      <div className="pr-kartu">
        <div className="pr-nama">{r.renbis}</div>
        <div className="pr-catatan">RKAP renbis ini belum diisi sehingga persentase pemakaian tidak dapat dihitung.</div>
      </div>
    );
  }
  const terpakai = Math.min(r.persen_terpakai, 100);
  const bagianIni = Math.max(Math.min(r.persen_setelah, 100) - terpakai, 0);
  const tutup = Math.max(100 - Math.min(r.persen_setelah, 100), 0);
  const kelas = warnaPersen(r.persen_setelah);

  return (
    <div className="pr-kartu">
      <div className="pr-atas">
        <div className="pr-nama">
          {r.renbis}
          {r.tahun ? <small> · RKAP {r.tahun}</small> : null}
        </div>
        <div className={`pr-persen pr-${warnaPersen(r.persen_terpakai)}`}>{persenTeks(r.persen_terpakai)}</div>
      </div>
      <div className="pr-uang">
        Terpakai <strong>{rupiah(r.terpakai)}</strong> dari RKAP <strong>{rupiah(r.rkap)}</strong>
      </div>
      <div className="pr-bar" role="progressbar" aria-valuenow={Math.round(r.persen_terpakai)} aria-valuemin={0} aria-valuemax={100} aria-label={`Pemakaian ${r.renbis}`}>
        <span className="pr-tutup" style={{ width: `${tutup}%` }} />
        {bagianIni > 0 ? <span className="pr-ini" style={{ left: `${terpakai}%`, width: `${bagianIni}%` }} /> : null}
      </div>
      <div className="pr-skala" aria-hidden="true">
        <span>0%</span>
        <span>70%</span>
        <span>90%</span>
        <span>100%</span>
      </div>
      <div className="pr-catatan">
        SPPD ini <strong>{rupiah(r.sppd_ini)}</strong> → setelah SPPD ini{' '}
        <strong className={`pr-${kelas}`}>
          {rupiah(r.setelah)} ({persenTeks(r.persen_setelah)})
        </strong>
        {r.persen_setelah > 100 ? <span className="pr-lebih"> · melebihi RKAP {rupiah(r.setelah - r.rkap)}</span> : <span> · sisa {rupiah(r.rkap - r.setelah)}</span>}
      </div>
    </div>
  );
};

BarisRenbis.propTypes = {
  r: PropTypes.shape({
    renbis: PropTypes.string,
    tahun: PropTypes.number,
    rkap: PropTypes.number,
    terpakai: PropTypes.number,
    persen_terpakai: PropTypes.number,
    sppd_ini: PropTypes.number,
    setelah: PropTypes.number,
    persen_setelah: PropTypes.number,
  }).isRequired,
};

const PemakaianRenbis = ({ idSppd }) => {
  const api = useAxios();
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!idSppd) return undefined;
    let batal = false;
    setData(null);
    api
      .get(`dapi/sppd/pengajuan/${idSppd}/renbis-pemakaian`)
      .then((res) => {
        if (!batal) setData(res.data.data || []);
      })
      .catch(() => {
        if (!batal) setData([]);
      });

    return () => {
      batal = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idSppd]);

  if (!data || data.length === 0) return null;

  return (
    <div className="lp-bagian">
      <p className="lp-label">Penggunaan anggaran renbis (RKAP)</p>
      {data.map((r) => (
        <BarisRenbis key={r.id} r={r} />
      ))}
    </div>
  );
};

PemakaianRenbis.propTypes = { idSppd: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) };
PemakaianRenbis.defaultProps = { idSppd: null };

export default PemakaianRenbis;
