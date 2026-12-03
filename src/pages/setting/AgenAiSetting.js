import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Input, Spinner } from 'reactstrap';
import MaterialIcon from '@material/react-material-icon';
import useAxios from '../../hooks/useAxios';
import AgenAiRiwayat from './AgenAiRiwayat';

const pesanGalat = (err) => err?.response?.data?.message || Object.values(err?.response?.data?.errors || {})[0]?.[0] || 'Terjadi kesalahan, coba lagi.';

const LABEL_EFFORT = { low: 'Low (cepat dan hemat)', medium: 'Medium', high: 'High', xhigh: 'Xhigh', max: 'Max (paling teliti)' };
const LABEL_SUMBER = { database: 'Disimpan di database (diisi superuser)', env: 'Dari konfigurasi server (.env)', kosong: 'Belum diisi' };

// Formulir pengaturan Agen AI untuk superuser: kunci API Anthropic (disimpan terenkripsi, tidak pernah ditampilkan utuh), model, dan tingkat usaha
const FormPengaturan = () => {
  const api = useAxios();
  const [data, setData] = useState(null);
  const [kunci, setKunci] = useState('');
  const [model, setModel] = useState('');
  const [effort, setEffort] = useState('');
  const [batasPesan, setBatasPesan] = useState('');
  const [batasToken, setBatasToken] = useState('');
  const [simpan, setSimpan] = useState(false);
  const [uji, setUji] = useState(false);
  const [pesan, setPesan] = useState(null); // { warna, teks }

  const terapkan = (d) => {
    setData(d);
    setModel(d.model);
    setEffort(d.effort || '');
    setBatasPesan(String(d.batas_pesan_harian ?? ''));
    setBatasToken(String(d.batas_token_harian ?? ''));
  };

  const muat = useCallback(async () => {
    try {
      const res = await api.get('dapi/ai/pengaturan');
      terapkan(res.data.data);
    } catch (e) {
      setPesan({ warna: 'danger', teks: pesanGalat(e) });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    muat();
  }, [muat]);

  const kirim = async () => {
    setSimpan(true);
    setPesan(null);
    try {
      const res = await api.put('dapi/ai/pengaturan', { kunci_api: kunci.trim() || null, model, effort: effort || null, batas_pesan_harian: batasPesan.trim() === '' ? null : Number(batasPesan), batas_token_harian: batasToken.trim() === '' ? null : Number(batasToken) });
      terapkan(res.data.data);
      setKunci('');
      setPesan({ warna: 'success', teks: res.data.message });
    } catch (e) {
      setPesan({ warna: 'danger', teks: pesanGalat(e) });
    } finally {
      setSimpan(false);
    }
  };

  const hapus = async () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Hapus kunci API dari database? Agen AI berhenti bekerja sampai kunci baru diisi.')) return;
    try {
      const res = await api.delete('dapi/ai/pengaturan/kunci');
      terapkan(res.data.data);
      setPesan({ warna: 'success', teks: res.data.message });
    } catch (e) {
      setPesan({ warna: 'danger', teks: pesanGalat(e) });
    }
  };

  const cobaKoneksi = async () => {
    setUji(true);
    setPesan(null);
    try {
      const res = await api.post('dapi/ai/pengaturan/uji');
      setPesan({ warna: 'success', teks: res.data.message });
    } catch (e) {
      setPesan({ warna: 'danger', teks: pesanGalat(e) });
    } finally {
      setUji(false);
    }
  };

  if (!data) {
    return pesan ? <Alert color={pesan.warna}>{pesan.teks}</Alert> : <Spinner size="sm" />;
  }

  return (
    <div style={{ maxWidth: 720 }}>
      {pesan ? <Alert color={pesan.warna}>{pesan.teks}</Alert> : null}
      {!data.tabel_ada ? (
        <Alert color="warning">
          Tabel pengaturan belum ada di database. Jalankan <b>db/2026-12-02/ai_pengaturan.sql</b> terlebih dulu.
        </Alert>
      ) : null}

      <div className="mb-4">
        <div className="fw-bold mb-1">Kunci API Anthropic (Claude)</div>
        <div className="small text-muted mb-2">
          Status:{' '}
          <b className={data.kunci_ada ? 'text-success' : 'text-danger'}>{data.kunci_ada ? `Terisi (${data.kunci_akhir})` : 'Belum diisi'}</b> · {LABEL_SUMBER[data.sumber_kunci]}
        </div>
        <Input
          type="password"
          autoComplete="new-password"
          placeholder={data.kunci_ada ? 'Kosongkan untuk mempertahankan kunci saat ini' : 'sk-ant-...'}
          value={kunci}
          onChange={(e) => setKunci(e.target.value)}
        />
        <div className="small text-muted mt-1">Kunci disimpan terenkripsi di server dan tidak pernah ditampilkan lagi setelah disimpan; hanya empat karakter terakhir yang terlihat.</div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-12 col-md-7">
          <div className="fw-bold mb-1">Model</div>
          <Input id="ai-model" aria-label="Model" type="select" value={model} onChange={(e) => setModel(e.target.value)}>
            {data.daftar_model.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </Input>
        </div>
        <div className="col-12 col-md-5">
          <div className="fw-bold mb-1">Tingkat usaha</div>
          <Input id="ai-effort" aria-label="Tingkat usaha" type="select" value={effort} onChange={(e) => setEffort(e.target.value)}>
            <option value="">Bawaan model</option>
            {data.daftar_effort.map((e) => (
              <option key={e} value={e}>
                {LABEL_EFFORT[e] || e}
              </option>
            ))}
          </Input>
        </div>
      </div>

      <div className="mb-4">
        <div className="fw-bold mb-1">Batas pemakaian harian per karyawan</div>
        <div className="small text-muted mb-2">
          Setiap karyawan dibatasi per hari; hitungan direset otomatis pukul 00.00. Karyawan melihat sisa pemakaiannya di panel Alischa. Isi 0 untuk tanpa batas. Batas token
          bersifat lunak: pesan yang sedang diproses boleh melewatinya, pesan berikutnya ditolak.
        </div>
        <div className="row g-3">
          <div className="col-12 col-md-6">
            <div className="small mb-1">Maksimal pesan per hari</div>
            <Input id="ai-batas-pesan" aria-label="Maksimal pesan per hari" type="number" min="0" max="100000" step="1" value={batasPesan} onChange={(e) => setBatasPesan(e.target.value)} />
          </div>
          <div className="col-12 col-md-6">
            <div className="small mb-1">Maksimal token per hari (masuk + keluar)</div>
            <Input id="ai-batas-token" aria-label="Maksimal token per hari" type="number" min="0" max="1000000000" step="1000" value={batasToken} onChange={(e) => setBatasToken(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="d-flex flex-wrap gap-2">
        <Button color="primary" disabled={simpan || !data.tabel_ada} onClick={kirim}>
          {simpan ? <Spinner size="sm" /> : <MaterialIcon icon="save" />} Simpan
        </Button>
        <Button color="secondary" outline disabled={uji || !data.kunci_ada} onClick={cobaKoneksi}>
          {uji ? <Spinner size="sm" /> : <MaterialIcon icon="wifi_tethering" />} Uji koneksi
        </Button>
        {data.sumber_kunci === 'database' ? (
          <Button color="danger" outline onClick={hapus}>
            <MaterialIcon icon="delete" /> Hapus kunci
          </Button>
        ) : null}
      </div>
    </div>
  );
};

// Halaman Setting > Agen AI: tab Pengaturan (kunci, model) dan Pemakaian & Riwayat (per karyawan)
const AgenAiSetting = () => {
  const [tab, setTab] = useState('pengaturan');

  return (
    <div>
      <div className="d-flex gap-2 mb-4" role="tablist" aria-label="Agen AI">
        {[
          ['pengaturan', 'Pengaturan'],
          ['riwayat', 'Pemakaian & Riwayat'],
        ].map(([k, label]) => (
          <Button key={k} role="tab" aria-selected={tab === k} color="primary" outline={tab !== k} size="sm" onClick={() => setTab(k)}>
            {label}
          </Button>
        ))}
      </div>
      {tab === 'pengaturan' ? <FormPengaturan /> : <AgenAiRiwayat />}
    </div>
  );
};

export default AgenAiSetting;
