import React, { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Badge, Button, Input, Spinner, Table } from 'reactstrap';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import useAxios from '../../hooks/useAxios';

// Setting > Log Aktivitas (SuperAdmin): login, logout, buka menu, unduh/buka dokumen, dan aksi pengguna beserta IP dan perangkat.
const pesanGalat = (err) => err?.response?.data?.message || 'Terjadi kesalahan, coba lagi.';
const angka = (n) => Number(n || 0).toLocaleString('id-ID');
const waktu = (v) => (v ? dayjs(v).locale('id').format('DD MMM YYYY HH:mm:ss') : '-');
const tgl = (d) => d.format('YYYY-MM-DD');
const PER_HALAMAN = 50;

const JENIS = {
  login: { nama: 'Login', warna: 'success' },
  login_gagal: { nama: 'Login gagal', warna: 'danger' },
  logout: { nama: 'Logout', warna: 'secondary' },
  menu: { nama: 'Buka menu', warna: 'info' },
  unduh: { nama: 'Unduh dokumen', warna: 'primary' },
  aksi: { nama: 'Aksi', warna: 'dark' },
};

const PRESET = [
  ['Hari ini', () => [dayjs(), dayjs()]],
  ['7 hari', () => [dayjs().subtract(6, 'day'), dayjs()]],
  ['30 hari', () => [dayjs().subtract(29, 'day'), dayjs()]],
  ['90 hari', () => [dayjs().subtract(89, 'day'), dayjs()]],
];

const Kartu = ({ jenis, jumlah, aktif, onPilih }) => (
  <button
    type="button"
    className={`border rounded-3 p-2 text-start bg-white w-100 ${aktif ? 'border-primary border-2' : ''}`}
    onClick={() => onPilih(aktif ? '' : jenis)}
    title="Klik untuk menyaring jenis ini"
  >
    <div className="small text-muted">{JENIS[jenis].nama}</div>
    <div className="fs-5 fw-bold">{angka(jumlah)}</div>
  </button>
);

Kartu.propTypes = { jenis: PropTypes.string.isRequired, jumlah: PropTypes.number, aktif: PropTypes.bool, onPilih: PropTypes.func.isRequired };
Kartu.defaultProps = { jumlah: 0, aktif: false };

const LogAktivitas = () => {
  const api = useAxios();
  const [rentang, setRentang] = useState(() => PRESET[0][1]());
  const [userId, setUserId] = useState('');
  const [jenis, setJenis] = useState('');
  const [ip, setIp] = useState('');
  const [cari, setCari] = useState('');
  const [halaman, setHalaman] = useState(1);
  const [pengguna, setPengguna] = useState([]);
  const [data, setData] = useState(null);
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState('');
  // filter teks baru dipakai saat tombol Cari ditekan / Enter
  const [teks, setTeks] = useState({ ip: '', cari: '' });

  useEffect(() => {
    api
      .get('dapi/aktivitas/pengguna')
      .then((res) => setPengguna(res.data.data || []))
      .catch(() => setPengguna([]));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const muat = useCallback(() => {
    setMemuat(true);
    setGalat('');
    api
      .get('dapi/aktivitas/log', {
        params: {
          dari: tgl(rentang[0]),
          sampai: tgl(rentang[1]),
          user_id: userId || undefined,
          jenis: jenis || undefined,
          ip: teks.ip || undefined,
          q: teks.cari || undefined,
          page: halaman,
          per_halaman: PER_HALAMAN,
        },
      })
      .then((res) => setData(res.data.data))
      .catch((e) => setGalat(pesanGalat(e)))
      .finally(() => setMemuat(false));
  }, [rentang, userId, jenis, teks, halaman]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    muat();
  }, [muat]);

  const ubahFilter = (fn) => {
    setHalaman(1);
    fn();
  };
  const terapkanTeks = () => ubahFilter(() => setTeks({ ip: ip.trim(), cari: cari.trim() }));
  const reset = () => {
    setRentang(PRESET[0][1]());
    setUserId('');
    setJenis('');
    setIp('');
    setCari('');
    setTeks({ ip: '', cari: '' });
    setHalaman(1);
  };

  const ringkasan = data?.ringkasan || {};
  const baris = data?.baris || [];

  return (
    <div>
      <Alert color="light" className="small border">
        Riwayat aktivitas pengguna: login, logout, buka menu, unduh atau buka dokumen, dan aksi simpan/ubah/hapus, lengkap dengan IP dan perangkat. Alamat
        MAC <strong>tidak bisa dibaca</strong> oleh aplikasi web (browser tidak pernah memberikannya), jadi perangkat dikenali lewat <strong>ID Perangkat</strong> (ID
        acak per browser) dan jenis browser/OS. IP yang tampil bisa berupa IP kantor yang dipakai bersama. Isi permintaan (password, berkas, pesan) tidak
        disimpan, dan catatan lebih lama dari 180 hari dihapus otomatis.
      </Alert>

      {data && data.tersedia === false ? (
        <Alert color="warning">Tabel log aktivitas belum dibuat di database. Jalankan script db/2026-12-08/log_aktivitas.sql terlebih dulu.</Alert>
      ) : null}

      <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
        <div>
          <div className="small text-muted">Periode</div>
          <div className="d-flex gap-1">
            {PRESET.map(([nama, fn]) => (
              <Button key={nama} size="sm" color="light" className="border" onClick={() => ubahFilter(() => setRentang(fn()))}>
                {nama}
              </Button>
            ))}
          </div>
        </div>
        <div>
          <div className="small text-muted">Dari</div>
          <Input type="date" bsSize="sm" value={tgl(rentang[0])} onChange={(e) => e.target.value && ubahFilter(() => setRentang([dayjs(e.target.value), rentang[1]]))} />
        </div>
        <div>
          <div className="small text-muted">Sampai</div>
          <Input type="date" bsSize="sm" value={tgl(rentang[1])} onChange={(e) => e.target.value && ubahFilter(() => setRentang([rentang[0], dayjs(e.target.value)]))} />
        </div>
        <div style={{ minWidth: 200 }}>
          <div className="small text-muted">Pengguna</div>
          <Input type="select" bsSize="sm" value={userId} onChange={(e) => ubahFilter(() => setUserId(e.target.value))}>
            <option value="">Semua pengguna</option>
            {pengguna.map((p) => (
              <option key={p.user_id} value={p.user_id}>
                {p.nama || `User ${p.user_id}`} ({angka(p.jumlah)})
              </option>
            ))}
          </Input>
        </div>
        <div>
          <div className="small text-muted">IP</div>
          <Input bsSize="sm" placeholder="mis. 103.12" value={ip} onChange={(e) => setIp(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && terapkanTeks()} style={{ width: 130 }} />
        </div>
        <div style={{ minWidth: 200 }}>
          <div className="small text-muted">Cari (nama, menu, dokumen)</div>
          <Input bsSize="sm" placeholder="kata kunci" value={cari} onChange={(e) => setCari(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && terapkanTeks()} />
        </div>
        <Button size="sm" color="primary" onClick={terapkanTeks}>
          Cari
        </Button>
        <Button size="sm" color="light" className="border" onClick={reset}>
          Reset
        </Button>
      </div>

      <div className="row g-2 mb-3">
        {Object.keys(JENIS).map((j) => (
          <div className="col-6 col-md-4 col-lg-2" key={j}>
            <Kartu jenis={j} jumlah={Number(ringkasan[j] || 0)} aktif={jenis === j} onPilih={(v) => ubahFilter(() => setJenis(v))} />
          </div>
        ))}
      </div>

      {galat ? <Alert color="danger">{galat}</Alert> : null}

      <div className="table-responsive">
        <Table size="sm" hover className="align-middle small">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Pengguna</th>
              <th>Jenis</th>
              <th>Aktivitas</th>
              <th>IP</th>
              <th>Perangkat</th>
              <th>ID Perangkat</th>
            </tr>
          </thead>
          <tbody>
            {memuat && baris.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-4">
                  <Spinner size="sm" /> Memuat...
                </td>
              </tr>
            ) : null}
            {!memuat && baris.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center text-muted py-4">
                  Tidak ada aktivitas pada filter ini.
                </td>
              </tr>
            ) : null}
            {baris.map((r) => (
              <tr key={r.id}>
                <td className="text-nowrap">{waktu(r.created_at)}</td>
                <td>
                  <div className="fw-semibold">{r.nama || '-'}</div>
                  <div className="text-muted">{r.employe_id || ''}</div>
                </td>
                <td>
                  <Badge color={JENIS[r.jenis]?.warna || 'secondary'}>{JENIS[r.jenis]?.nama || r.jenis}</Badge>
                </td>
                <td style={{ maxWidth: 360 }}>
                  <div>{r.deskripsi || '-'}</div>
                  {r.path ? (
                    <div className="text-muted text-break">
                      {r.metode ? `${r.metode} ` : ''}
                      {r.path}
                      {r.status ? ` · ${r.status}` : ''}
                    </div>
                  ) : null}
                </td>
                <td className="text-nowrap" title={r.ip_rantai || ''}>
                  {r.ip || '-'}
                </td>
                <td>{r.perangkat || '-'}</td>
                <td className="text-nowrap text-muted" title={r.device_id || ''}>
                  {r.device_id ? `${r.device_id.slice(0, 8)}…` : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>

      <div className="d-flex justify-content-between align-items-center">
        <div className="small text-muted">
          {data ? `${angka(data.total)} aktivitas · halaman ${angka(data.halaman)} dari ${angka(data.halaman_terakhir || 1)}` : ''}
          {memuat && baris.length > 0 ? ' · memuat...' : ''}
        </div>
        <div className="d-flex gap-1">
          <Button size="sm" color="light" className="border" disabled={halaman <= 1 || memuat} onClick={() => setHalaman((h) => h - 1)}>
            Sebelumnya
          </Button>
          <Button size="sm" color="light" className="border" disabled={!data || halaman >= (data.halaman_terakhir || 1) || memuat} onClick={() => setHalaman((h) => h + 1)}>
            Berikutnya
          </Button>
        </div>
      </div>
    </div>
  );
};

export default LogAktivitas;
