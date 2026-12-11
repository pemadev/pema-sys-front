import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import PropTypes from 'prop-types';
import DataTable from 'react-data-table-component';
import { Badge, Button, ButtonGroup, FormGroup, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader } from 'reactstrap';
import useAuth from '../../hooks/useAuth';
import useAxios from '../../hooks/useAxios';
import rupiah from '../../utils/rupiah';
import { alert } from '../../components/atoms/Toast';

const STATUS = {
  submit: { label: 'Diajukan', warna: 'warning' },
  progress: { label: 'Diproses', warna: 'info' },
  done: { label: 'Selesai', warna: 'success' },
  reject: { label: 'Ditolak', warna: 'danger' },
};
const galat = (err) => err?.response?.data?.message || err.message;
const waktu = (t) => (t ? new Date(t).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-');
const urlBerkas = (p) => `${process.env.REACT_APP_BASEURL}inven/${p}`;

// Pengajuan & proses servis. Semua karyawan melihat pengajuannya sendiri; PIC Aset memeriksa, memproses, dan menyelesaikan.
const Request = ({ refetch2 }) => {
  const { auth } = useAuth();
  const api = useAxios();
  const location = useLocation();
  const isPic = auth.user.roles.includes('PicAsset');
  const inputBerkas = useRef(null);

  const [daftar, setDaftar] = useState([]);
  const [memuat, setMemuat] = useState(true);
  const [filter, setFilter] = useState('aktif');
  const [cari, setCari] = useState('');
  const [dat, setDat] = useState(null); // pengajuan yang dibuka
  const [tolak, setTolak] = useState(false);
  const [biaya, setBiaya] = useState('');
  const [bukti, setBukti] = useState('');
  const [mengunggah, setMengunggah] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  const muat = useCallback(
    () =>
      api
        .get(`dapi/inv/getrservice${isPic ? '?semua=1' : ''}`)
        .then((res) => {
          setDaftar(res.data.data || []);
          return res.data.data || [];
        })
        .catch((err) => alert('error', galat(err)))
        .finally(() => setMemuat(false)),
    [isPic],
  );

  useEffect(() => {
    muat();
  }, [muat]);

  // tautan dari notifikasi (?servis=<id>): PIC langsung melihat pengajuan yang masih menunggu, sekali saja
  const servisDariLink = new URLSearchParams(location.search).get('servis');
  const sudahDibuka = useRef(false);
  useEffect(() => {
    if (!servisDariLink || sudahDibuka.current || !daftar.length || !isPic) return;
    const row = daftar.find((r) => String(r.id) === servisDariLink && r.status === 'submit');
    if (!row) return;
    sudahDibuka.current = true;
    setDat(row);
  }, [servisDariLink, daftar, isPic]);

  const hitung = useMemo(() => {
    const h = { semua: daftar.length, aktif: 0, submit: 0, progress: 0, done: 0, reject: 0 };
    daftar.forEach((r) => {
      h[r.status] = (h[r.status] || 0) + 1;
      if (r.status === 'submit' || r.status === 'progress') h.aktif += 1;
    });

    return h;
  }, [daftar]);

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();

    return daftar.filter((r) => {
      if (filter === 'aktif' ? !['submit', 'progress'].includes(r.status) : filter !== 'semua' && r.status !== filter) return false;

      return !q || [r.asset_number, r.asset_name, r.complaint, r.requester].some((x) => String(x || '').toLowerCase().includes(q));
    });
  }, [daftar, filter, cari]);

  const buka = (row) => {
    setDat(row);
    setBiaya('');
    setBukti('');
  };
  const tutup = () => {
    setDat(null);
    setTolak(false);
  };
  const segarkan = () => {
    muat();
    if (refetch2) refetch2();
  };

  const ubahStatus = (status) => {
    setSibuk(true);
    api
      .post('dapi/inven/service/update', { id: dat.id, status })
      .then((res) => {
        if (res?.data?.success) {
          alert('success', status === 'progress' ? 'Pengajuan diproses' : 'Pengajuan ditolak');
          tutup();
          segarkan();
        } else {
          alert('error', res?.data?.message || 'Gagal mengubah status');
        }
      })
      .catch((err) => alert('error', galat(err)))
      .finally(() => setSibuk(false));
  };

  const pilihBukti = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (f.type !== 'application/pdf') {
      alert('error', 'Bukti servis harus berupa berkas PDF');
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      alert('error', 'Ukuran bukti maksimal 10 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setMengunggah(true);
      api
        .post('dapi/inven/service/upload', { id: dat.id, base64file: reader.result.slice(reader.result.lastIndexOf(',') + 1), asset_number: dat.asset_number })
        .then((res) => {
          if (res?.data?.success) setBukti(res.data.data.filename);
          else alert('error', res?.data?.message || 'Bukti gagal diunggah');
        })
        .catch((err) => alert('error', galat(err)))
        .finally(() => setMengunggah(false));
    };
    reader.readAsDataURL(f);
  };

  const selesai = () => {
    if (biaya === '' || Number(biaya) < 0 || !Number.isInteger(Number(biaya))) {
      alert('error', 'Isi biaya servis dengan angka bulat (boleh 0)');
      return;
    }
    setSibuk(true);
    api
      .post('dapi/inven/service/done', { id: dat.id, cost: Number(biaya), proof: bukti || null })
      .then((res) => {
        if (res?.data?.success) {
          alert('success', 'Servis ditandai selesai');
          tutup();
          segarkan();
        } else {
          alert('error', res?.data?.message || 'Gagal menyimpan');
        }
      })
      .catch((err) => alert('error', galat(err)))
      .finally(() => setSibuk(false));
  };

  const FILTER = [
    ['aktif', 'Berjalan'],
    ['submit', 'Diajukan'],
    ['progress', 'Diproses'],
    ['done', 'Selesai'],
    ['reject', 'Ditolak'],
    ['semua', 'Semua'],
  ];

  const kolom = [
    { name: 'Nomor Aset', selector: (r) => r.asset_number, minWidth: '190px', wrap: true, hide: 'md' },
    { name: 'Nama Aset', selector: (r) => r.asset_name, minWidth: '160px', wrap: true, sortable: true },
    { name: 'Keluhan', selector: (r) => r.complaint, minWidth: '200px', wrap: true },
    { name: 'Pengaju', selector: (r) => r.requester, minWidth: '130px', wrap: true, hide: 'lg' },
    { name: 'Tanggal Pengajuan', selector: (r) => r.created_at, format: (r) => waktu(r.created_at), minWidth: '170px', sortable: true, hide: 'md' },
    {
      name: 'Status',
      minWidth: '110px',
      selector: (r) => r.status,
      cell: (r) => <Badge color={STATUS[r.status]?.warna || 'secondary'}>{STATUS[r.status]?.label || r.status}</Badge>,
    },
    {
      name: 'Aksi',
      minWidth: '120px',
      cell: (r) => (
        <Button size="sm" color="primary" outline onClick={() => buka(r)}>
          {isPic && r.status === 'submit' ? 'Periksa' : isPic && r.status === 'progress' ? 'Selesaikan' : 'Lihat Detail'}
        </Button>
      ),
    },
  ];

  return (
    <>
      <div className="aset-toolbar mb-3">
        <ButtonGroup size="sm" className="flex-wrap">
          {FILTER.map(([k, label]) => (
            <Button key={k} color="secondary" outline active={filter === k} onClick={() => setFilter(k)}>
              {label} ({hitung[k] || 0})
            </Button>
          ))}
        </ButtonGroup>
        <Input type="search" className="aset-cari" placeholder="Cari nomor, nama aset, keluhan, atau pengaju" value={cari} onChange={(e) => setCari(e.target.value)} />
      </div>

      <DataTable
        columns={kolom}
        data={tampil}
        progressPending={memuat}
        responsive
        pagination
        paginationPerPage={15}
        defaultSortFieldId={5}
        defaultSortAsc={false}
        noDataComponent={daftar.length === 0 ? 'Belum ada pengajuan servis' : 'Tidak ada pengajuan yang sesuai'}
        expandableRows
        expandableRowsComponent={({ data }) => (
          <div className="px-4 py-2 small">
            <div>
              <span className="text-muted">Nomor aset:</span> {data.asset_number}
            </div>
            <div>
              <span className="text-muted">Pengaju:</span> {data.requester}, {waktu(data.created_at)}
            </div>
          </div>
        )}
      />

      <Modal isOpen={!!dat} toggle={tutup} size="lg" scrollable fullscreen="sm">
        <ModalHeader toggle={tutup}>
          {dat?.asset_name} <Badge color={STATUS[dat?.status]?.warna || 'secondary'}>{STATUS[dat?.status]?.label}</Badge>
        </ModalHeader>
        <ModalBody>
          {dat && (
            <>
              <table className="aset-kv">
                <tbody>
                  <tr>
                    <td>Nomor Aset</td>
                    <td>{dat.asset_number}</td>
                  </tr>
                  <tr>
                    <td>Keluhan</td>
                    <td>{dat.complaint}</td>
                  </tr>
                  <tr>
                    <td>Lokasi</td>
                    <td>{dat.location}</td>
                  </tr>
                  <tr>
                    <td>Pengaju</td>
                    <td>{dat.requester}</td>
                  </tr>
                  <tr>
                    <td>Diajukan</td>
                    <td>{waktu(dat.created_at)}</td>
                  </tr>
                  {(dat.status === 'done' || dat.status === 'reject') && (
                    <tr>
                      <td>{dat.status === 'done' ? 'Selesai' : 'Ditolak'}</td>
                      <td>{waktu(dat.updated_at)}</td>
                    </tr>
                  )}
                  {dat.status === 'done' && (
                    <>
                      <tr>
                        <td>Biaya Servis</td>
                        <td>{rupiah(dat.cost || 0)}</td>
                      </tr>
                      <tr>
                        <td>Bukti Servis</td>
                        <td>
                          {dat.proof ? (
                            <a href={urlBerkas(dat.proof)} target="_blank" rel="noreferrer">
                              Lihat bukti (PDF)
                            </a>
                          ) : (
                            '-'
                          )}
                        </td>
                      </tr>
                    </>
                  )}
                  <tr>
                    <td>Aset</td>
                    <td>
                      <a href={`/asset/${dat.asset_id}`} target="_blank" rel="noreferrer">
                        Lihat detail aset
                      </a>
                    </td>
                  </tr>
                </tbody>
              </table>

              {dat.foto?.length > 0 && (
                <>
                  <h6 className="aset-judul-bagian">Foto Bukti Kerusakan</h6>
                  <div className="d-flex flex-wrap gap-2">
                    {dat.foto.map((f) => (
                      <a key={f} href={urlBerkas(f)} target="_blank" rel="noreferrer">
                        <img src={urlBerkas(f)} alt="Foto bukti kerusakan" style={{ width: 96, height: 96, objectFit: 'cover', border: '1px solid #d0d5dd' }} />
                      </a>
                    ))}
                  </div>
                </>
              )}

              {isPic && dat.status === 'progress' && (
                <div className="aset-panel mt-3">
                  <h6 className="fw-semibold">Penyelesaian Servis</h6>
                  <FormGroup>
                    <Label for="in_biaya">Biaya servis (rupiah)</Label>
                    <Input id="in_biaya" type="number" min={0} value={biaya} onChange={(e) => setBiaya(e.target.value)} />
                    {biaya !== '' && Number(biaya) >= 0 && <div className="aset-catatan mt-1">{rupiah(Number(biaya))}</div>}
                  </FormGroup>
                  <FormGroup className="mb-0">
                    <Label className="d-block">Bukti servis (PDF, opsional)</Label>
                    <input ref={inputBerkas} type="file" accept="application/pdf" className="d-none" onChange={pilihBukti} />
                    <Button size="sm" outline color="secondary" disabled={mengunggah} onClick={() => inputBerkas.current.click()}>
                      {mengunggah ? 'Mengunggah . . .' : bukti ? 'Ganti berkas' : 'Pilih berkas PDF'}
                    </Button>
                    {bukti && <span className="ms-2 small text-success">Terunggah: {bukti.split('/').pop()}</span>}
                  </FormGroup>
                </div>
              )}
            </>
          )}
        </ModalBody>
        {isPic && dat && (dat.status === 'submit' || dat.status === 'progress') && (
          <ModalFooter>
            {dat.status === 'submit' && (
              <Button color="primary" disabled={sibuk} onClick={() => ubahStatus('progress')}>
                Proses Servis
              </Button>
            )}
            {dat.status === 'progress' && (
              <Button color="success" disabled={sibuk || mengunggah} onClick={selesai}>
                {sibuk ? 'Menyimpan . . .' : 'Tandai Selesai'}
              </Button>
            )}
            <Button color="danger" outline disabled={sibuk} onClick={() => setTolak(true)}>
              Tolak
            </Button>
          </ModalFooter>
        )}
      </Modal>

      <Modal isOpen={tolak} toggle={() => setTolak(false)} size="sm" centered>
        <ModalHeader toggle={() => setTolak(false)}>Tolak Pengajuan?</ModalHeader>
        <ModalBody>Pengajuan servis untuk {dat?.asset_name} akan ditolak dan tidak dapat diproses lagi.</ModalBody>
        <ModalFooter>
          <Button
            color="danger"
            disabled={sibuk}
            onClick={() => {
              setTolak(false);
              ubahStatus('reject');
            }}
          >
            Ya, Tolak
          </Button>
          <Button color="secondary" outline onClick={() => setTolak(false)}>
            Batal
          </Button>
        </ModalFooter>
      </Modal>
    </>
  );
};

Request.propTypes = {
  refetch2: PropTypes.func,
};
Request.defaultProps = { refetch2: null };

export default Request;
