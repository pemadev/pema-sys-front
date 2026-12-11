import React, { useEffect, useRef, useState } from 'react';
import { Badge, Button, Input, Modal, ModalHeader, ModalBody, ModalFooter, FormGroup, Label, Progress, Table, Row, Col } from 'reactstrap';
import DataTable from 'react-data-table-component';
import XLSX from 'xlsx';
import useAxios from '../../hooks/useAxios';
import { alert } from '../../components/atoms/Toast';

const waktu = (t) =>
  t ? new Date(t).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

const galat = (err) => err?.response?.data?.message || err.message;

// Stock opname: PIC memeriksa tiap unit aset (ketik / pindai nomor atau QR) dan menandainya ditemukan atau tidak
const StockOpname = () => {
  const api = useAxios();
  const [daftar, setDaftar] = useState([]);
  const [buka, setBuka] = useState(null); // id opname yang sedang dibuka
  const [detail, setDetail] = useState(null);
  const [baru, setBaru] = useState(false);
  const [nama, setNama] = useState('');
  const [ket, setKet] = useState('');
  const [kode, setKode] = useState('');
  const [kondisi, setKondisi] = useState('baik');
  const [catatan, setCatatan] = useState('');
  const [cari, setCari] = useState('');
  const [pesan, setPesan] = useState(null);
  const kodeRef = useRef(null);

  const muatDaftar = () =>
    api
      .get('dapi/inven/opname')
      .then((res) => setDaftar(res.data.data || []))
      .catch((err) => alert('error', galat(err)));

  const muatDetail = (id) =>
    api
      .get(`dapi/inven/opname/${id}`)
      .then((res) => setDetail(res.data.data))
      .catch((err) => alert('error', galat(err)));

  useEffect(() => {
    muatDaftar();
  }, []);

  useEffect(() => {
    if (buka) muatDetail(buka);
    else setDetail(null);
  }, [buka]);

  const mulai = () => {
    api
      .post('dapi/inven/opname', { nama, keterangan: ket })
      .then((res) => {
        setBaru(false);
        setNama('');
        setKet('');
        muatDaftar();
        setBuka(res.data.data.id);
      })
      .catch((err) => alert('error', galat(err)));
  };

  const cek = (kodeUnit, hasil) => {
    if (!kodeUnit.trim()) return Promise.resolve();
    return api
      .post(`dapi/inven/opname/${buka}/cek`, {
        kode: kodeUnit.trim(),
        hasil,
        kondisi: hasil === 'ditemukan' ? kondisi : null,
        catatan: catatan.trim() || null,
      })
      .then((res) => {
        setPesan({ warna: 'success', teks: res.data.message + (res.data.data.sudah_dicek_sebelumnya ? ' (diperbarui)' : '') });
        setKode('');
        setCatatan('');
        muatDetail(buka);
        if (kodeRef.current) kodeRef.current.focus();
      })
      .catch((err) => setPesan({ warna: 'danger', teks: galat(err) }));
  };

  const tutup = () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Tutup stock opname ini? ${detail.belum.length} unit belum diperiksa tidak bisa diperiksa lagi.`)) return;
    api
      .post(`dapi/inven/opname/${buka}/tutup`)
      .then((res) => {
        alert('success', res.data.message);
        muatDaftar();
        muatDetail(buka);
      })
      .catch((err) => alert('error', galat(err)));
  };

  const unduh = () => {
    const baris = [
      ...detail.sudah.map((r) => ({
        Nomor: r.asset_number,
        Nama: r.name,
        Lokasi: r.location,
        Hasil: r.hasil === 'ditemukan' ? 'Ditemukan' : 'Tidak ditemukan',
        Kondisi: r.kondisi || '-',
        Catatan: r.catatan || '',
        'Dicek Oleh': r.dicek_oleh,
        Waktu: waktu(r.waktu),
      })),
      ...detail.belum.map((r) => ({
        Nomor: r.asset_number,
        Nama: r.name,
        Lokasi: r.location,
        Hasil: 'Belum diperiksa',
        Kondisi: '-',
        Catatan: '',
        'Dicek Oleh': '',
        Waktu: '',
      })),
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(baris), 'Opname');
    XLSX.writeFile(wb, `StockOpname-${detail.opname.nama.replace(/[^\w-]+/g, '_')}.xlsx`);
  };

  // ---------------------------------------------------------------- tampilan daftar
  if (!buka) {
    return (
      <>
        <div className="aset-toolbar">
          <span className="aset-catatan">Pemeriksaan fisik berkala: setiap unit aset dicek ada atau tidaknya.</span>
          <Button color="dark" outline onClick={() => setBaru(true)}>
            Mulai Stock Opname
          </Button>
        </div>
        <Table hover responsive>
          <thead>
            <tr>
              <th>Nama</th>
              <th>Dimulai</th>
              <th>Oleh</th>
              <th style={{ minWidth: 200 }}>Progres</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {daftar.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center text-muted">
                  Belum ada stock opname
                </td>
              </tr>
            )}
            {daftar.map((d) => (
              <tr key={d.id}>
                <td>{d.nama}</td>
                <td>{waktu(d.created_at)}</td>
                <td>{d.dibuat_nama}</td>
                <td>
                  <Progress value={d.total ? (d.dicek / d.total) * 100 : 0} style={{ height: 8 }} />
                  <small>
                    {d.dicek}/{d.total} diperiksa · {d.ditemukan} ditemukan · {d.tidak_ditemukan} tidak ada
                  </small>
                </td>
                <td>
                  <Badge color={d.status === 'open' ? 'primary' : 'secondary'}>{d.status === 'open' ? 'Berjalan' : 'Selesai'}</Badge>
                </td>
                <td>
                  <Button size="sm" color="primary" outline onClick={() => setBuka(d.id)}>
                    {d.status === 'open' ? 'Lanjutkan' : 'Lihat'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>

        <Modal isOpen={baru} toggle={() => setBaru(false)}>
          <ModalHeader toggle={() => setBaru(false)}>Mulai Stock Opname</ModalHeader>
          <ModalBody>
            <FormGroup>
              <Label for="op_nama">Nama</Label>
              <Input id="op_nama" value={nama} maxLength={150} placeholder="Contoh: Opname Semester II 2026" onChange={(e) => setNama(e.target.value)} />
            </FormGroup>
            <FormGroup>
              <Label for="op_ket">Keterangan (opsional)</Label>
              <Input id="op_ket" value={ket} maxLength={255} onChange={(e) => setKet(e.target.value)} />
            </FormGroup>
          </ModalBody>
          <ModalFooter>
            <Button color="primary" disabled={nama.trim().length < 3} onClick={mulai}>
              Mulai
            </Button>
          </ModalFooter>
        </Modal>
      </>
    );
  }

  // ---------------------------------------------------------------- tampilan satu opname
  if (!detail) return <div className="text-muted">Memuat . . .</div>;
  const berjalan = detail.opname.status === 'open';
  const q = cari.trim().toLowerCase();
  const belum = detail.belum.filter((r) => !q || r.asset_number.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || String(r.location).toLowerCase().includes(q));
  const ditemukan = detail.sudah.filter((r) => r.hasil === 'ditemukan').length;

  return (
    <>
      <div className="aset-toolbar">
        <div>
          <Button color="link" className="p-0 me-3" onClick={() => { setBuka(null); setPesan(null); muatDaftar(); }}>
            ← Kembali
          </Button>
          <strong>{detail.opname.nama}</strong>{' '}
          <Badge color={berjalan ? 'primary' : 'secondary'}>{berjalan ? 'Berjalan' : 'Selesai'}</Badge>
        </div>
        <div className="aset-toolbar-aksi">
          <Button color="success" outline onClick={unduh}>
            Unduh Excel
          </Button>
          {berjalan && (
            <Button color="danger" outline onClick={tutup}>
              Tutup Opname
            </Button>
          )}
        </div>
      </div>

      <Progress value={detail.total ? (detail.sudah.length / detail.total) * 100 : 0} className="mb-1" />
      <div className="mb-3 aset-catatan">
        {detail.sudah.length} dari {detail.total} unit diperiksa · {ditemukan} ditemukan · {detail.sudah.length - ditemukan} tidak ditemukan ·{' '}
        {detail.belum.length} belum
      </div>

      {berjalan && (
        <div className="aset-panel mb-3">
          <Row className="g-2 align-items-end">
            <Col xs="12" md="5">
              <Label for="op_kode" className="mb-1">
                Nomor aset / isi QR
              </Label>
              <Input
                id="op_kode"
                innerRef={kodeRef}
                value={kode}
                placeholder="Ketik atau pindai, lalu tekan Enter"
                onChange={(e) => setKode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') cek(kode, 'ditemukan');
                }}
              />
            </Col>
            <Col xs="6" md="2">
              <Label for="op_kondisi" className="mb-1">
                Kondisi
              </Label>
              <Input id="op_kondisi" type="select" value={kondisi} onChange={(e) => setKondisi(e.target.value)}>
                <option value="baik">Baik</option>
                <option value="rusak">Rusak</option>
              </Input>
            </Col>
            <Col xs="6" md="3">
              <Label for="op_catatan" className="mb-1">
                Catatan
              </Label>
              <Input id="op_catatan" value={catatan} maxLength={255} onChange={(e) => setCatatan(e.target.value)} />
            </Col>
            <Col xs="12" md="2">
              <Button color="success" block onClick={() => cek(kode, 'ditemukan')}>
                Ditemukan
              </Button>
            </Col>
          </Row>
          {pesan && <div className={`mt-2 text-${pesan.warna}`}>{pesan.teks}</div>}
        </div>
      )}

      <h5 className="aset-judul-bagian">Belum Diperiksa ({detail.belum.length})</h5>
      <DataTable
        dense
        responsive
        pagination
        paginationPerPage={10}
        data={belum}
        subHeader
        subHeaderComponent={<Input type="search" className="aset-cari" placeholder="Cari nomor, nama, atau lokasi" value={cari} onChange={(e) => setCari(e.target.value)} />}
        columns={[
          { name: 'Nomor', selector: (r) => r.asset_number, sortable: true, grow: 2 },
          { name: 'Nama', selector: (r) => r.name, sortable: true, grow: 2 },
          { name: 'Lokasi', selector: (r) => r.location, sortable: true },
          ...(berjalan
            ? [
                {
                  name: '',
                  grow: 2,
                  cell: (r) => (
                    <>
                      <Button size="sm" color="success" outline className="me-1" onClick={() => cek(String(r.id_child), 'ditemukan')}>
                        Ada
                      </Button>
                      <Button size="sm" color="danger" outline onClick={() => cek(String(r.id_child), 'tidak_ditemukan')}>
                        Tidak ada
                      </Button>
                    </>
                  ),
                },
              ]
            : []),
        ]}
        noDataComponent="Semua unit sudah diperiksa"
      />

      <h5 className="aset-judul-bagian">Sudah Diperiksa ({detail.sudah.length})</h5>
      <DataTable
        dense
        responsive
        pagination
        paginationPerPage={10}
        data={detail.sudah}
        columns={[
          { name: 'Nomor', selector: (r) => r.asset_number, sortable: true, grow: 2 },
          { name: 'Nama', selector: (r) => r.name, sortable: true, grow: 2 },
          {
            name: 'Hasil',
            selector: (r) => (
              <Badge color={r.hasil === 'ditemukan' ? (r.kondisi === 'rusak' ? 'warning' : 'success') : 'danger'}>
                {r.hasil === 'ditemukan' ? `Ditemukan (${r.kondisi || 'baik'})` : 'Tidak ditemukan'}
              </Badge>
            ),
            grow: 2,
          },
          { name: 'Catatan', selector: (r) => r.catatan || '-' },
          { name: 'Oleh', selector: (r) => r.dicek_oleh },
          { name: 'Waktu', selector: (r) => waktu(r.waktu), grow: 2 },
        ]}
        noDataComponent="Belum ada yang diperiksa"
      />
    </>
  );
};

export default StockOpname;
