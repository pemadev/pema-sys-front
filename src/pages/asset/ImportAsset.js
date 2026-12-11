import React, { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import MaterialIcon from '@material/react-material-icon';
import XLSX from 'xlsx';
import { Button, Modal, ModalHeader, ModalBody, ModalFooter, Table, Alert } from 'reactstrap';
import useAxios from '../../hooks/useAxios';
import { alert } from '../../components/atoms/Toast';

// nama kolom di Excel (huruf besar/kecil dan spasi tidak dibedakan) -> nama field di API
const ALIAS = {
  nama: 'name',
  name: 'name',
  jenis: 'type',
  type: 'type',
  harga: 'price',
  hargabeli: 'price',
  price: 'price',
  vendor: 'vendor',
  tanggal: 'acquisition',
  tanggalperolehan: 'acquisition',
  acquisition: 'acquisition',
  lokasi: 'location',
  location: 'location',
  jumlah: 'amount',
  amount: 'amount',
  penempatan: 'lokasi_tipe',
  tipelokasi: 'lokasi_tipe',
  lokasitipe: 'lokasi_tipe',
  punyachild: 'punya_child',
  punya_child: 'punya_child',
  penanggungjawab: 'responsible',
  responsible: 'responsible',
};

const kunci = (k) => String(k).toLowerCase().replace(/[\s_-]/g, '');

const tglLokal = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const bacaExcel = (buffer) => {
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: true });
  return rows
    .map((r) => {
      const o = {};
      Object.keys(r).forEach((k) => {
        const f = ALIAS[kunci(k)];
        if (!f) return;
        const v = r[k];
        o[f] = v instanceof Date ? tglLokal(v) : typeof v === 'string' ? v.trim() : v;
      });
      return o;
    })
    .filter((o) => Object.values(o).some((v) => v !== '' && v != null));
};

const unduhTemplate = () => {
  const contoh = [
    {
      nama: 'Kursi Staf',
      jenis: 'PNM',
      harga: 1800000,
      vendor: 'CV Contoh',
      tanggal_perolehan: '2026-12-01',
      lokasi: 'Ruang Staff',
      penempatan: 'kantor',
      jumlah: 5,
      punya_child: 'ya',
      penanggung_jawab: '201702004',
    },
    {
      nama: 'Printer Epson L121',
      jenis: 'PDM',
      harga: 1800000,
      vendor: '',
      tanggal_perolehan: '2026-12-01',
      lokasi: 'Ruang Dirut',
      penempatan: 'kantor',
      jumlah: 1,
      punya_child: 'tidak',
      penanggung_jawab: '',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(contoh);
  const petunjuk = XLSX.utils.aoa_to_sheet([
    ['Kolom', 'Keterangan'],
    ['nama', 'Wajib. Nama barang'],
    ['jenis', 'Wajib. Kode jenis: PDM, PNM, KDR, TNH'],
    ['harga', 'Wajib. Harga beli per unit, angka bulat tanpa titik'],
    ['vendor', 'Opsional'],
    ['tanggal_perolehan', 'Wajib. Format YYYY-MM-DD, tidak boleh di masa depan'],
    ['lokasi', 'Wajib bila penempatan = kantor'],
    ['penempatan', 'kantor (default) = berada di kantor; orang = melekat pada penanggung jawab (lokasi boleh kosong)'],
    ['jumlah', 'Jumlah unit (default 1)'],
    ['punya_child', 'ya = barang berjumlah banyak bernomor turunan (kursi); tidak = satu barang. Kosong = otomatis (jumlah > 1 berarti ya)'],
    ['penanggung_jawab', 'ID karyawan atau nama persis, pisahkan dengan koma. Kosong = Anda sendiri'],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Asset');
  XLSX.utils.book_append_sheet(wb, petunjuk, 'Petunjuk');
  XLSX.writeFile(wb, 'Template-Impor-Asset.xlsx');
};

const ImportAsset = ({ refetch }) => {
  const api = useAxios();
  const inputRef = useRef(null);
  const [buka, setBuka] = useState(false);
  const [rows, setRows] = useState([]);
  const [errors, setErrors] = useState([]);
  const [valid, setValid] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  const tutup = () => {
    setBuka(false);
    setRows([]);
    setErrors([]);
    setValid(false);
  };

  const periksa = async (data) => {
    setSibuk(true);
    setErrors([]);
    setValid(false);
    try {
      const res = await api.post('dapi/inven/import', { rows: data, commit: false });
      setValid(!!res.data.success);
    } catch (err) {
      const d = err?.response?.data;
      if (d?.data?.errors) setErrors(d.data.errors);
      else alert('error', d?.message || err.message);
    } finally {
      setSibuk(false);
    }
  };

  const pilihBerkas = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = bacaExcel(reader.result);
        if (!data.length) {
          alert('error', 'Tidak ada baris data di berkas ini');
          return;
        }
        if (data.length > 500) {
          alert('error', 'Maksimal 500 baris sekali impor');
          return;
        }
        setRows(data);
        periksa(data);
      } catch (err) {
        alert('error', 'Berkas tidak bisa dibaca. Pakai template Excel (.xlsx)');
      }
    };
    reader.readAsArrayBuffer(f);
  };

  const simpan = async () => {
    setSibuk(true);
    try {
      const res = await api.post('dapi/inven/import', { rows, commit: true });
      alert('success', res.data.message);
      tutup();
      refetch();
    } catch (err) {
      const d = err?.response?.data;
      if (d?.data?.errors) setErrors(d.data.errors);
      alert('error', d?.message || err.message);
    } finally {
      setSibuk(false);
    }
  };

  return (
    <>
      <Button color="secondary" outline onClick={() => setBuka(true)}>
        <MaterialIcon icon="upload_file" /> Impor Excel
      </Button>
      <Modal isOpen={buka} toggle={tutup} size="xl" scrollable fullscreen="md">
        <ModalHeader toggle={tutup}>Impor Asset dari Excel</ModalHeader>
        <ModalBody>
          <div className="aset-toolbar-aksi mb-3">
            <Button color="secondary" outline onClick={unduhTemplate}>
              Unduh Template
            </Button>
            <Button color="primary" onClick={() => inputRef.current.click()} disabled={sibuk}>
              Pilih Berkas Excel
            </Button>
            <input ref={inputRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={pilihBerkas} />
          </div>
          <div className="aset-catatan mb-3">
            Tiap baris menjadi satu asset. Nomor asset dibuat otomatis. Gambar memakai gambar bawaan dan bisa diganti dari halaman detail.
          </div>

          {sibuk && <div className="text-muted">Memeriksa . . .</div>}
          {errors.length > 0 && (
            <Alert color="danger">
              <strong>Perbaiki dulu, belum ada yang disimpan:</strong>
              <ul className="mb-0 mt-2">
                {errors.slice(0, 30).map((e) => (
                  <li key={e.baris}>
                    Baris {e.baris}: {e.pesan}
                  </li>
                ))}
                {errors.length > 30 && <li>dan {errors.length - 30} baris lain</li>}
              </ul>
            </Alert>
          )}
          {valid && <Alert color="success">{rows.length} baris valid dan siap disimpan.</Alert>}

          {rows.length > 0 && (
            <div className="table-responsive">
              <Table size="sm" bordered>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Nama</th>
                    <th>Jenis</th>
                    <th>Harga</th>
                    <th>Tanggal</th>
                    <th>Lokasi</th>
                    <th>Penempatan</th>
                    <th>Jumlah</th>
                    <th>Turunan</th>
                    <th>Penanggung Jawab</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 100).map((r, i) => ({ ...r, no: i + 1 })).map((r) => (
                    <tr key={r.no} className={errors.some((e) => e.baris === r.no) ? 'table-danger' : ''}>
                      <td>{r.no}</td>
                      <td>{r.name}</td>
                      <td>{r.type}</td>
                      <td>{r.price}</td>
                      <td>{r.acquisition}</td>
                      <td>{r.location}</td>
                      <td>{r.lokasi_tipe}</td>
                      <td>{r.amount}</td>
                      <td>{r.punya_child}</td>
                      <td>{r.responsible}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              {rows.length > 100 && <div className="text-muted small">Menampilkan 100 baris pertama dari {rows.length}.</div>}
            </div>
          )}
        </ModalBody>
        <ModalFooter>
          <Button color="success" onClick={simpan} disabled={!valid || sibuk}>
            Simpan {valid ? `${rows.length} asset` : ''}
          </Button>
          <Button color="secondary" outline onClick={tutup}>
            Batal
          </Button>
        </ModalFooter>
      </Modal>
    </>
  );
};

ImportAsset.propTypes = { refetch: PropTypes.func };

export default ImportAsset;
