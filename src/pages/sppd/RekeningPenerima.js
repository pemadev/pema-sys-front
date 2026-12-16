import React, { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import MaterialIcon from '@material/react-material-icon';
import useAxios from '../../hooks/useAxios';

const PERAN = { pelaksana: 'Pelaksana SPPD', admin: 'Admin pengaju (penerima biaya hotel)' };
const KOSONG = { nama_bank: '', nomor_rekening: '', nama_akun_bank: '' };

const tgl = (v) => {
  const d = v ? new Date(String(v).replace(' ', 'T')) : null;

  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
};

const Pilihan = ({ r, aktif, onPilih, catatan }) => (
  <button type="button" className={`lp-opsi${aktif ? ' aktif' : ''}`} onClick={() => onPilih(r)} style={{ textAlign: 'left', width: '100%' }}>
    <span>
      <div className="lp-opsi-judul">
        {r.nama_bank} - {r.nomor_rekening}
      </div>
      <div className="lp-opsi-ket">
        a.n. {r.nama_akun_bank}
        {catatan ? ` · ${catatan}` : ''}
      </div>
    </span>
  </button>
);

Pilihan.propTypes = {
  r: PropTypes.shape({ nama_bank: PropTypes.string, nomor_rekening: PropTypes.string, nama_akun_bank: PropTypes.string }).isRequired,
  aktif: PropTypes.bool,
  onPilih: PropTypes.func.isRequired,
  catatan: PropTypes.string,
};
Pilihan.defaultProps = { aktif: false, catatan: '' };

// Rekening penerima SPPD pada lembar proses keuangan (uang muka dan realisasi): pilih dari data HR atau riwayat, atau input baru
const RekeningPenerima = ({ idSppd }) => {
  const api = useAxios();
  const [daftar, setDaftar] = useState([]);
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState('');
  const [buka, setBuka] = useState(null); // peran yang sedang diubah
  const [form, setForm] = useState(KOSONG);
  const [sumber, setSumber] = useState('manual');
  const [simpan, setSimpan] = useState(false);

  const muat = useCallback(() => {
    if (!idSppd) return;
    setMemuat(true);
    api
      .get(`dapi/sppd/pengajuan/${idSppd}/rekening`)
      .then((res) => setDaftar(res.data.data || []))
      .catch((e) => setGalat(e?.response?.data?.message || 'Rekening penerima gagal dimuat'))
      .finally(() => setMemuat(false));
  }, [idSppd]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setBuka(null);
    setGalat('');
    muat();
  }, [muat]);

  const mulaiUbah = (b) => {
    setGalat('');
    setBuka(b.peran);
    setForm(b.terpilih ? { nama_bank: b.terpilih.nama_bank, nomor_rekening: b.terpilih.nomor_rekening, nama_akun_bank: b.terpilih.nama_akun_bank } : { ...KOSONG, nama_akun_bank: b.nama || '' });
    setSumber('manual');
  };

  const ubahIsi = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setSumber('manual');
  };

  const pilih = (r, dari) => {
    setForm({ nama_bank: r.nama_bank, nomor_rekening: r.nomor_rekening, nama_akun_bank: r.nama_akun_bank });
    setSumber(dari);
  };

  const kirim = async (peran) => {
    setSimpan(true);
    setGalat('');
    try {
      const res = await api.post(`dapi/sppd/pengajuan/${idSppd}/rekening`, { peran, ...form, sumber });
      setDaftar((d) => d.map((x) => (x.peran === peran ? res.data.data : x)));
      setBuka(null);
    } catch (e) {
      setGalat(e?.response?.data?.message || 'Rekening gagal disimpan');
    } finally {
      setSimpan(false);
    }
  };

  if (memuat && daftar.length === 0) return <div className="lp-bagian"><div className="lp-kosong">Memuat rekening penerima...</div></div>;
  if (daftar.length === 0) return galat ? <div className="lp-bagian"><div className="lp-kosong">{galat}</div></div> : null;

  return (
    <div className="lp-bagian">
      <p className="lp-label">Rekening penerima</p>
      {galat ? <div className="lp-kosong" style={{ marginBottom: 8, color: '#b42318' }}>{galat}</div> : null}
      {daftar.map((b) => (
        <div className="lp-rate" key={b.peran}>
          <div className="lp-rate-kepala">
            <strong>
              {PERAN[b.peran]}: {b.nama}
            </strong>
            {buka !== b.peran ? (
              <button type="button" className="lp-tautan lp-tautan-kecil" onClick={() => mulaiUbah(b)}>
                <MaterialIcon icon="edit" /> Ubah rekening
              </button>
            ) : null}
          </div>
          <div className="lp-rate-meta">
            {b.terpilih ? (
              <>
                <strong>
                  {b.terpilih.nama_bank} - {b.terpilih.nomor_rekening}
                </strong>{' '}
                a.n. {b.terpilih.nama_akun_bank}
                <small className="lp-pct">{b.dari_pilihan ? `Dipilih tim keuangan${b.diubah_oleh ? ` (${b.diubah_oleh})` : ''}` : 'Dari data HR'}</small>
              </>
            ) : (
              <em>Belum ada rekening di data HR, mohon input rekening.</em>
            )}
          </div>
          {b.terakhir_dipakai ? (
            <div className="lp-rate-meta">
              Terakhir dipakai:{' '}
              <strong>
                {b.terakhir_dipakai.nama_bank} - {b.terakhir_dipakai.nomor_rekening}
              </strong>{' '}
              a.n. {b.terakhir_dipakai.nama_akun_bank}
              <small className="lp-pct">
                {b.terakhir_dipakai.terakhir ? tgl(b.terakhir_dipakai.terakhir) : ''}
                {` · dipakai ${b.terakhir_dipakai.dipakai}x`}
                {b.terakhir_dipakai.sumber === 'manual' ? ' · diinput keuangan' : ''}
              </small>
            </div>
          ) : (
            <div className="lp-rate-meta">
              <small className="lp-pct">Belum ada riwayat pemakaian rekening untuk penerima ini.</small>
            </div>
          )}

          {buka === b.peran ? (
            <div style={{ marginTop: 10 }}>
              {b.hr.length > 0 ? (
                <>
                  <p className="lp-label">Data HR</p>
                  {b.hr.map((r) => (
                    <Pilihan key={`hr-${r.nomor_rekening}`} r={r} aktif={sumber === 'hr' && form.nomor_rekening === r.nomor_rekening} onPilih={(x) => pilih(x, 'hr')} catatan={`${r.aktif ? 'aktif' : 'tidak aktif'}${r.dipakai ? `, dipakai ${r.dipakai}x, terakhir ${tgl(r.terakhir)}` : ', belum pernah dipakai'}`} />
                  ))}
                </>
              ) : null}
              {b.riwayat.length > 0 ? (
                <>
                  <p className="lp-label" style={{ marginTop: 8 }}>Riwayat rekening yang pernah dipakai</p>
                  {b.riwayat.map((r) => (
                    <Pilihan
                      key={`rw-${r.nomor_rekening}`}
                      r={r}
                      aktif={sumber === 'riwayat' && form.nomor_rekening === r.nomor_rekening}
                      onPilih={(x) => pilih(x, 'riwayat')}
                      catatan={`dipakai ${r.dipakai}x${r.terakhir ? `, terakhir ${tgl(r.terakhir)}` : ''}${r.sumber === 'manual' ? ', diinput keuangan' : ''}`}
                    />
                  ))}
                </>
              ) : null}
              <p className="lp-label" style={{ marginTop: 8 }}>Atau input / edit rekening</p>
              <div className="lp-form">
                <label className="lp-field" htmlFor={`rek-bank-${b.peran}`}>
                  <span className="lp-field-nama">Nama bank</span>
                  <input id={`rek-bank-${b.peran}`} className="lp-input" maxLength={100} placeholder="mis. Bank Syariah Indonesia" value={form.nama_bank} onChange={(e) => ubahIsi('nama_bank', e.target.value)} />
                </label>
                <label className="lp-field" htmlFor={`rek-no-${b.peran}`}>
                  <span className="lp-field-nama">Nomor rekening</span>
                  <input id={`rek-no-${b.peran}`} className="lp-input" inputMode="numeric" maxLength={50} value={form.nomor_rekening} onChange={(e) => ubahIsi('nomor_rekening', e.target.value)} />
                </label>
                <label className="lp-field lp-penuh" htmlFor={`rek-an-${b.peran}`}>
                  <span className="lp-field-nama">Nama pemilik rekening</span>
                  <input id={`rek-an-${b.peran}`} className="lp-input" maxLength={150} value={form.nama_akun_bank} onChange={(e) => ubahIsi('nama_akun_bank', e.target.value)} />
                </label>
              </div>
              <small className="lp-pct">Rekening yang disimpan dipakai pada voucher SPPD ini dan masuk ke riwayat rekening penerima.</small>
              <div className="lp-aktual-aksi">
                <button type="button" className="lp-tombol" onClick={() => setBuka(null)} disabled={simpan}>
                  Batal
                </button>
                <button type="button" className="lp-tombol utama" onClick={() => kirim(b.peran)} disabled={simpan || !form.nama_bank.trim() || !form.nomor_rekening.trim() || !form.nama_akun_bank.trim()}>
                  {simpan ? 'Menyimpan...' : 'Simpan rekening'}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
};

RekeningPenerima.propTypes = { idSppd: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) };
RekeningPenerima.defaultProps = { idSppd: null };

export default RekeningPenerima;
