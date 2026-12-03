import React, { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Button, Input, Modal, ModalBody, ModalHeader, Spinner, Table } from 'reactstrap';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import useAxios from '../../hooks/useAxios';
import renderMarkdown from '../../components/agenai/renderMarkdown';

const pesanGalat = (err) => err?.response?.data?.message || 'Terjadi kesalahan, coba lagi.';
const angka = (n) => Number(n || 0).toLocaleString('id-ID');
const usd = (n) => `US$ ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
const waktu = (v) => (v ? dayjs(v).locale('id').format('DD MMM YYYY HH:mm') : '-');
const tgl = (d) => d.format('YYYY-MM-DD');

const PRESET = [
  ['Bulan ini', () => [dayjs().startOf('month'), dayjs()]],
  ['7 hari', () => [dayjs().subtract(6, 'day'), dayjs()]],
  ['30 hari', () => [dayjs().subtract(29, 'day'), dayjs()]],
  ['Tahun ini', () => [dayjs().startOf('year'), dayjs()]],
];

const Kartu = ({ judul, nilai, ket }) => (
  <div className="border rounded-3 p-3 h-100">
    <div className="small text-muted">{judul}</div>
    <div className="fs-5 fw-bold">{nilai}</div>
    {ket ? <div className="small text-muted">{ket}</div> : null}
  </div>
);

Kartu.propTypes = { judul: PropTypes.string.isRequired, nilai: PropTypes.string.isRequired, ket: PropTypes.string };
Kartu.defaultProps = { ket: '' };

// isi satu percakapan (hanya baca)
const DetailPercakapan = ({ id, onTutup }) => {
  const api = useAxios();
  const [data, setData] = useState(null);
  const [galat, setGalat] = useState('');

  useEffect(() => {
    if (!id) return;
    setData(null);
    setGalat('');
    api
      .get(`dapi/ai/riwayat/percakapan/${id}`)
      .then((res) => setData(res.data.data))
      .catch((e) => setGalat(pesanGalat(e)));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Modal isOpen={!!id} toggle={onTutup} size="lg" scrollable>
      <ModalHeader toggle={onTutup}>
        {data ? data.percakapan.judul : 'Percakapan'}
        {data ? (
          <div className="small fw-normal text-muted">
            {data.karyawan.nama}
            {data.karyawan.jabatan ? ` · ${data.karyawan.jabatan}` : ''} · {waktu(data.percakapan.created_at)}
          </div>
        ) : null}
      </ModalHeader>
      <ModalBody>
        {galat ? <Alert color="danger">{galat}</Alert> : null}
        {!data && !galat ? <Spinner size="sm" /> : null}
        {data
          ? data.pesan.map((m) => (
              <div key={m.id} className={`mb-3 d-flex flex-column ${m.peran === 'user' ? 'align-items-end' : 'align-items-start'}`}>
                <div className={`rounded-3 px-3 py-2 ${m.peran === 'user' ? 'bg-primary text-white' : 'border'}`} style={{ maxWidth: '92%', wordBreak: 'break-word' }}>
                  {m.lampiran.length ? (
                    <div className="small mb-1">
                      {m.lampiran.map((l) => (
                        <span key={`${l.nama}-${l.ukuran}`} className="me-2">
                          📎 {l.nama}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {m.peran === 'user' ? <span style={{ whiteSpace: 'pre-wrap' }}>{m.isi}</span> : <div className="agen-ai__md">{renderMarkdown(m.isi)}</div>}
                </div>
                <div className="small text-muted mt-1">
                  {waktu(m.created_at)}
                  {m.peran === 'assistant' && (m.token_masuk || m.token_keluar) ? ` · ${angka(m.token_masuk)} masuk / ${angka(m.token_keluar)} keluar token` : ''}
                  {m.status && m.status !== 'ok' ? ` · ${m.status}` : ''}
                </div>
              </div>
            ))
          : null}
      </ModalBody>
    </Modal>
  );
};

DetailPercakapan.propTypes = { id: PropTypes.number, onTutup: PropTypes.func.isRequired };
DetailPercakapan.defaultProps = { id: null };

// daftar percakapan satu karyawan
const PercakapanKaryawan = ({ karyawan, dari, sampai, onTutup }) => {
  const api = useAxios();
  const [halaman, setHalaman] = useState(1);
  const [data, setData] = useState(null);
  const [galat, setGalat] = useState('');
  const [buka, setBuka] = useState(null);

  useEffect(() => {
    setHalaman(1);
  }, [karyawan?.employe_id]);

  useEffect(() => {
    if (!karyawan) return;
    setData(null);
    setGalat('');
    api
      .get(`dapi/ai/riwayat/karyawan/${encodeURIComponent(karyawan.employe_id)}`, { params: { dari, sampai, page: halaman } })
      .then((res) => setData(res.data.data))
      .catch((e) => setGalat(pesanGalat(e)));
  }, [karyawan, dari, sampai, halaman]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <Modal isOpen={!!karyawan} toggle={onTutup} size="lg" scrollable>
        <ModalHeader toggle={onTutup}>
          Riwayat {karyawan?.nama}
          <div className="small fw-normal text-muted">
            {karyawan?.jabatan || ''} · {dayjs(dari).format('DD MMM YYYY')} s.d. {dayjs(sampai).format('DD MMM YYYY')}
          </div>
        </ModalHeader>
        <ModalBody>
          {galat ? <Alert color="danger">{galat}</Alert> : null}
          {!data && !galat ? <Spinner size="sm" /> : null}
          {data && data.percakapan.length === 0 ? <div className="text-muted">Tidak ada percakapan pada periode ini.</div> : null}
          {data && data.percakapan.length > 0 ? (
            <>
              <Table hover responsive size="sm" className="align-middle">
                <thead>
                  <tr>
                    <th>Percakapan</th>
                    <th className="text-end">Pesan</th>
                    <th className="text-end">Token</th>
                    <th>Terakhir</th>
                  </tr>
                </thead>
                <tbody>
                  {data.percakapan.map((p) => (
                    <tr key={p.id} role="button" style={{ cursor: 'pointer' }} onClick={() => setBuka(p.id)}>
                      <td style={{ maxWidth: 280 }} className="text-truncate">
                        {p.judul}
                      </td>
                      <td className="text-end">{angka(p.jumlah_pesan)}</td>
                      <td className="text-end text-nowrap">
                        {angka(p.token_masuk)} / {angka(p.token_keluar)}
                      </td>
                      <td className="text-nowrap">{waktu(p.updated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <div className="d-flex justify-content-between align-items-center">
                <small className="text-muted">{angka(data.jumlah)} percakapan</small>
                <div className="d-flex gap-2 align-items-center">
                  <Button size="sm" outline disabled={halaman <= 1} onClick={() => setHalaman((h) => h - 1)}>
                    Sebelumnya
                  </Button>
                  <small>
                    {data.halaman} / {data.terakhir}
                  </small>
                  <Button size="sm" outline disabled={halaman >= data.terakhir} onClick={() => setHalaman((h) => h + 1)}>
                    Berikutnya
                  </Button>
                </div>
              </div>
            </>
          ) : null}
        </ModalBody>
      </Modal>
      <DetailPercakapan id={buka} onTutup={() => setBuka(null)} />
    </>
  );
};

PercakapanKaryawan.propTypes = {
  karyawan: PropTypes.shape({ employe_id: PropTypes.string, nama: PropTypes.string, jabatan: PropTypes.string }),
  dari: PropTypes.string.isRequired,
  sampai: PropTypes.string.isRequired,
  onTutup: PropTypes.func.isRequired,
};
PercakapanKaryawan.defaultProps = { karyawan: null };

// Pemakaian dan riwayat Agen AI per karyawan (superuser)
const AgenAiRiwayat = () => {
  const api = useAxios();
  const [dari, setDari] = useState(tgl(dayjs().startOf('month')));
  const [sampai, setSampai] = useState(tgl(dayjs()));
  const [data, setData] = useState(null);
  const [muat, setMuat] = useState(false);
  const [galat, setGalat] = useState('');
  const [pilih, setPilih] = useState(null);

  const ambil = useCallback(async () => {
    setMuat(true);
    setGalat('');
    try {
      const res = await api.get('dapi/ai/riwayat/ringkasan', { params: { dari, sampai } });
      setData(res.data.data);
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setMuat(false);
    }
  }, [dari, sampai]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    ambil();
  }, [ambil]);

  const total = data?.total;

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        {PRESET.map(([label, hitung]) => (
          <Button
            key={label}
            size="sm"
            outline
            color="primary"
            onClick={() => {
              const [a, b] = hitung();
              setDari(tgl(a));
              setSampai(tgl(b));
            }}
          >
            {label}
          </Button>
        ))}
        <Input type="date" bsSize="sm" style={{ width: 'auto' }} aria-label="Dari tanggal" value={dari} max={sampai} onChange={(e) => setDari(e.target.value)} />
        <span className="text-muted small">s.d.</span>
        <Input type="date" bsSize="sm" style={{ width: 'auto' }} aria-label="Sampai tanggal" value={sampai} min={dari} onChange={(e) => setSampai(e.target.value)} />
        {muat ? <Spinner size="sm" /> : null}
      </div>

      {galat ? <Alert color="danger">{galat}</Alert> : null}

      {total ? (
        <div className="row g-3 mb-4">
          <div className="col-6 col-lg">
            <Kartu judul="Karyawan memakai" nilai={angka(total.karyawan)} />
          </div>
          <div className="col-6 col-lg">
            <Kartu judul="Percakapan" nilai={angka(total.percakapan)} />
          </div>
          <div className="col-6 col-lg">
            <Kartu judul="Pertanyaan" nilai={angka(total.pertanyaan)} />
          </div>
          <div className="col-6 col-lg">
            <Kartu judul="Token" nilai={angka(total.token_masuk + total.token_keluar)} ket={`${angka(total.token_masuk)} masuk · ${angka(total.token_keluar)} keluar`} />
          </div>
          <div className="col-12 col-lg">
            <Kartu judul="Perkiraan biaya" nilai={usd(total.biaya_usd)} ket="Perkiraan dari harga publik per token" />
          </div>
        </div>
      ) : null}

      {data && data.karyawan.length === 0 ? <div className="text-muted">Belum ada pemakaian pada periode ini.</div> : null}
      {data && data.karyawan.length > 0 ? (
        <Table hover responsive size="sm" className="align-middle">
          <thead>
            <tr>
              <th>Karyawan</th>
              <th className="text-end">Percakapan</th>
              <th className="text-end">Pertanyaan</th>
              <th className="text-end">Token masuk</th>
              <th className="text-end">Token keluar</th>
              <th className="text-end">Perkiraan biaya</th>
              <th>Terakhir</th>
              <th aria-label="Aksi" />
            </tr>
          </thead>
          <tbody>
            {data.karyawan.map((k) => (
              <tr key={k.employe_id}>
                <td>
                  <div className="fw-semibold">{k.nama}</div>
                  <div className="small text-muted">{k.jabatan || k.employe_id}</div>
                </td>
                <td className="text-end">{angka(k.percakapan)}</td>
                <td className="text-end">{angka(k.pertanyaan)}</td>
                <td className="text-end">{angka(k.token_masuk)}</td>
                <td className="text-end">{angka(k.token_keluar)}</td>
                <td className="text-end text-nowrap">{usd(k.biaya_usd)}</td>
                <td className="text-nowrap">{waktu(k.terakhir)}</td>
                <td className="text-end">
                  <Button size="sm" outline color="primary" onClick={() => setPilih(k)}>
                    Riwayat
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : null}

      <p className="small text-muted mt-3 mb-0">Membuka isi percakapan seseorang dicatat di log server. Isi lampiran tidak disimpan; hanya nama, jenis, dan ukurannya.</p>

      <PercakapanKaryawan karyawan={pilih} dari={data?.dari || dari} sampai={data?.sampai || sampai} onTutup={() => setPilih(null)} />
    </div>
  );
};

export default AgenAiRiwayat;
