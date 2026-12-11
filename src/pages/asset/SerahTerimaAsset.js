import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import Select from 'react-select';
import { Badge, Button, FormGroup, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader, Table } from 'reactstrap';
import useAxios from '../../hooks/useAxios';
import { alert } from '../../components/atoms/Toast';
import { unduhBuktiSerahDocx } from './bastDocx';

const galat = (err) => err?.response?.data?.message || err.message;
const hariIni = () => new Date().toISOString().slice(0, 10);
const KOSONG = { nama: '', jumlah: 1, satuan: 'Unit', kondisi: 'Baik' };
const LABEL_JENIS = { serah_terima: 'Serah Terima', serah_kembali: 'Serah Kembali' };
const tglId = (t) => new Date(`${String(t).slice(0, 10)}T00:00:00`).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });

// Berita acara serah terima / serah kembali aset. PIC Aset mengisi kelengkapan, mencetak formatnya,
// lalu mengunggah berkas yang sudah ditandatangani sebagai bukti.
// permintaan: { kunci, pihak1, pihak2 } dari halaman detail saat penanggung jawab berganti (membuka formulir otomatis).
const SerahTerimaAsset = ({ assetId, asset, permintaan }) => {
  const api = useAxios();
  const [info, setInfo] = useState(null);
  const [karyawan, setKaryawan] = useState([]);
  const [buka, setBuka] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [jenis, setJenis] = useState('serah_terima');
  const [tanggal, setTanggal] = useState(hariIni());
  const [pihak1, setPihak1] = useState(null);
  const [pihak2, setPihak2] = useState(null);
  const [unit, setUnit] = useState([]);
  const [lengkap, setLengkap] = useState([]);
  const [kondisi, setKondisi] = useState('Baik');
  // "Mengetahui" = PUK Divisi Umum, diambil dari data divisi (berubah otomatis bila PUK berganti)
  const [tahuNama, setTahuNama] = useState('');
  const [tahuJabatan, setTahuJabatan] = useState('');
  const [unggahId, setUnggahId] = useState(null);
  const inputBerkas = useRef(null);

  const muat = useCallback(
    () =>
      api
        .get(`dapi/inven/${assetId}/serah-terima`)
        .then((res) => setInfo(res.data.data))
        .catch((err) => alert('error', galat(err))),
    [assetId],
  );

  useEffect(() => {
    muat();
    api
      .get('api/employe/assignment-list?search=all')
      .then((res) => setKaryawan(res.data.data || []))
      .catch(() => setKaryawan([]));
    api
      .get('dapi/inven/mengetahui')
      .then((res) => {
        setTahuNama(res.data.data?.nama || '');
        setTahuJabatan(res.data.data?.jabatan || '');
      })
      .catch(() => {});
  }, [assetId]);

  const opsi = useMemo(() => karyawan.map((k) => ({ value: k.value, label: k.label })), [karyawan]);
  const nomorUnit = useMemo(() => info?.unit || [], [info]);
  const pemegang = (asset?.responsible_list || []).map((r) => ({ value: r.employe_id, label: r.first_name }));

  const cari = (id) => opsi.find((o) => String(o.value) === String(id)) || null;

  const bukaForm = (awal = {}) => {
    setJenis(awal.jenis || 'serah_terima');
    setTanggal(hariIni());
    setPihak1(awal.pihak1 ? cari(awal.pihak1) : pemegang[0] || null);
    setPihak2(awal.pihak2 ? cari(awal.pihak2) : null);
    setUnit(nomorUnit);
    setLengkap([]);
    setKondisi('Baik');
    setBuka(true);
  };

  // formulir terbuka otomatis setelah penanggung jawab diganti di halaman detail
  useEffect(() => {
    if (permintaan?.kunci && info && opsi.length) bukaForm({ pihak1: permintaan.pihak1, pihak2: permintaan.pihak2 });
  }, [permintaan?.kunci, info, opsi.length]);

  const ubahBaris = (i, kolom, nilai) => setLengkap((l) => l.map((b, n) => (n === i ? { ...b, [kolom]: nilai } : b)));

  const cetak = async (data) => {
    await unduhBuktiSerahDocx(data, info?.asset?.name || asset?.name || 'Aset', `Bukti-Serah-Terima-${(info?.asset?.name || 'aset').replace(/[^A-Za-z0-9]+/g, '-')}-${String(data.tanggal).slice(0, 10)}`);
  };

  const simpan = async (sekaligusCetak) => {
    if (!pihak1 || !pihak2) {
      alert('error', 'Pilih pihak pertama dan pihak kedua');
      return;
    }
    if (pihak1.value === pihak2.value) {
      alert('error', 'Pihak pertama dan pihak kedua tidak boleh orang yang sama');
      return;
    }
    if (!unit.length) {
      alert('error', 'Pilih minimal satu unit yang diserahkan');
      return;
    }
    const baris = lengkap.filter((b) => b.nama.trim());
    const muatan = {
      id_asset: Number(assetId),
      jenis,
      tanggal,
      pihak1_id: String(pihak1.value),
      pihak2_id: String(pihak2.value),
      unit,
      kelengkapan: baris.map((b) => ({ ...b, jumlah: Number(b.jumlah) || 1 })),
      kondisi: kondisi.trim() || 'Baik',
      mengetahui_nama: tahuNama.trim() || null,
      mengetahui_jabatan: tahuJabatan.trim() || null,
    };
    setSibuk(true);
    try {
      const res = await api.post('dapi/inven/serah-terima', muatan);
      alert('success', res.data.message);
      setBuka(false);
      const segar = await api.get(`dapi/inven/${assetId}/serah-terima`);
      setInfo(segar.data.data);
      if (sekaligusCetak) {
        const dibuat = segar.data.data.data.find((r) => r.id === res.data.data.id);
        if (dibuat) await cetak(dibuat).catch((err) => alert('error', `Dokumen gagal dibuat: ${err?.message || err}`));
      }
    } catch (err) {
      alert('error', galat(err));
    } finally {
      setSibuk(false);
    }
  };

  const pilihBerkas = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f || !unggahId) return;
    if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(f.type)) {
      alert('error', 'Berkas harus PDF atau foto (JPG/PNG/WEBP)');
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      alert('error', 'Ukuran berkas maksimal 10 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      api
        .post(`dapi/inven/serah-terima/${unggahId}/berkas`, { berkas: reader.result })
        .then((res) => {
          alert('success', res.data.message);
          muat();
        })
        .catch((err) => alert('error', galat(err)));
    reader.readAsDataURL(f);
  };

  const hapus = (r) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Hapus berita acara ini? Hanya bisa bila belum ada berkas bertanda tangan.')) return;
    api
      .post(`dapi/inven/serah-terima/${r.id}/hapus`)
      .then((res) => {
        alert('success', res.data.message);
        muat();
      })
      .catch((err) => alert('error', galat(err)));
  };

  if (!info) return null;

  return (
    <div className="mt-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <h5 className="aset-judul-bagian mb-0">Berita Acara Serah Terima</h5>
        <Button size="sm" color="primary" outline onClick={() => bukaForm()}>
          Buat Berita Acara
        </Button>
      </div>
      <div className="aset-catatan mb-2">Buat saat penanggung jawab berganti: isi kelengkapan, unduh formatnya (Word), cetak, tandatangani, lalu unggah berkas bukti.</div>
      <input ref={inputBerkas} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="d-none" onChange={pilihBerkas} />
      {info.data.length === 0 ? (
        <div className="aset-catatan">Belum ada berita acara untuk aset ini.</div>
      ) : (
        <div className="table-responsive">
          <Table size="sm" bordered>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Jenis</th>
                <th>Pihak Pertama</th>
                <th>Pihak Kedua</th>
                <th>Berkas Bertanda Tangan</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {info.data.map((r) => (
                <tr key={r.id}>
                  <td>{tglId(r.tanggal)}</td>
                  <td>{LABEL_JENIS[r.jenis]}</td>
                  <td>{r.pihak1_nama}</td>
                  <td>{r.pihak2_nama}</td>
                  <td>
                    {r.berkas ? (
                      <a href={`${process.env.REACT_APP_BASEURL}inven/${r.berkas}`} target="_blank" rel="noreferrer">
                        Lihat berkas
                      </a>
                    ) : (
                      <Badge color="warning">Belum diunggah</Badge>
                    )}
                  </td>
                  <td className="text-nowrap">
                    <Button size="sm" color="secondary" outline className="me-1" onClick={() => cetak(r).catch((err) => alert('error', `Dokumen gagal dibuat: ${err?.message || err}`))}>
                      Unduh Word
                    </Button>
                    <Button
                      size="sm"
                      color="success"
                      outline
                      className="me-1"
                      onClick={() => {
                        setUnggahId(r.id);
                        setTimeout(() => inputBerkas.current?.click(), 0);
                      }}
                    >
                      {r.berkas ? 'Ganti Berkas' : 'Unggah'}
                    </Button>
                    {!r.berkas && (
                      <Button size="sm" color="danger" outline onClick={() => hapus(r)}>
                        Hapus
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}

      <Modal isOpen={buka} toggle={() => setBuka(false)} size="lg" scrollable fullscreen="sm">
        <ModalHeader toggle={() => setBuka(false)}>Berita Acara Serah Terima Aset</ModalHeader>
        <ModalBody>
          <div className="row">
            <FormGroup className="col-md-6">
              <Label for="st_jenis">Jenis</Label>
              <Input id="st_jenis" type="select" value={jenis} onChange={(e) => setJenis(e.target.value)}>
                <option value="serah_terima">Serah terima (diserahkan kepada penanggung jawab baru)</option>
                <option value="serah_kembali">Serah kembali (dikembalikan oleh pemegang)</option>
              </Input>
            </FormGroup>
            <FormGroup className="col-md-6">
              <Label for="st_tgl">Tanggal</Label>
              <Input id="st_tgl" type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
            </FormGroup>
          </div>
          <div className="row">
            <FormGroup className="col-md-6">
              <Label>Pihak Pertama (yang menyerahkan)</Label>
              <Select options={opsi} value={pihak1} onChange={setPihak1} placeholder="Pilih karyawan" />
            </FormGroup>
            <FormGroup className="col-md-6">
              <Label>Pihak Kedua (yang menerima)</Label>
              <Select options={opsi} value={pihak2} onChange={setPihak2} placeholder="Pilih karyawan" />
            </FormGroup>
          </div>
          <div className="aset-catatan mb-2">Nama dan jabatan diambil dari data karyawan saat disimpan.</div>

          {nomorUnit.length > 1 && (
            <FormGroup>
              <Label className="d-block">Unit yang diserahkan</Label>
              <div className="d-flex flex-wrap gap-2 mb-1">
                <Button size="sm" outline onClick={() => setUnit(nomorUnit)}>
                  Pilih semua
                </Button>
                <Button size="sm" outline onClick={() => setUnit([])}>
                  Kosongkan
                </Button>
              </div>
              <div style={{ maxHeight: 130, overflowY: 'auto' }} className="border rounded p-2">
                {nomorUnit.map((n) => (
                  <FormGroup check key={n}>
                    <Input
                      id={`st_unit_${n}`}
                      type="checkbox"
                      checked={unit.includes(n)}
                      onChange={(e) => setUnit((u) => (e.target.checked ? [...u, n] : u.filter((x) => x !== n)))}
                    />
                    <Label for={`st_unit_${n}`} check>
                      {n}
                    </Label>
                  </FormGroup>
                ))}
              </div>
            </FormGroup>
          )}

          <FormGroup>
            <Label className="d-block">Kelengkapan (opsional, mis. tas, charger, mouse)</Label>
            {lengkap.map((b, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <div key={i} className="d-flex flex-wrap gap-2 mb-2">
                <Input style={{ flex: '2 1 160px' }} placeholder="Nama kelengkapan" value={b.nama} maxLength={150} onChange={(e) => ubahBaris(i, 'nama', e.target.value)} />
                <Input style={{ flex: '0 0 80px' }} type="number" min={1} value={b.jumlah} onChange={(e) => ubahBaris(i, 'jumlah', e.target.value)} />
                <Input style={{ flex: '0 0 90px' }} placeholder="Satuan" value={b.satuan} maxLength={30} onChange={(e) => ubahBaris(i, 'satuan', e.target.value)} />
                <Input style={{ flex: '1 1 100px' }} placeholder="Kondisi" value={b.kondisi} maxLength={50} onChange={(e) => ubahBaris(i, 'kondisi', e.target.value)} />
                <Button color="danger" outline onClick={() => setLengkap((l) => l.filter((_, n) => n !== i))}>
                  &times;
                </Button>
              </div>
            ))}
            <Button size="sm" outline onClick={() => setLengkap((l) => [...l, { ...KOSONG }])}>
              + Tambah kelengkapan
            </Button>
          </FormGroup>

          <div className="row">
            <FormGroup className="col-md-4">
              <Label for="st_kondisi">Kondisi aset</Label>
              <Input id="st_kondisi" value={kondisi} maxLength={100} onChange={(e) => setKondisi(e.target.value)} />
            </FormGroup>
            <FormGroup className="col-md-4">
              <Label for="st_tn">Mengetahui (nama)</Label>
              <Input id="st_tn" value={tahuNama} maxLength={150} onChange={(e) => setTahuNama(e.target.value)} />
            </FormGroup>
            <FormGroup className="col-md-4">
              <Label for="st_tj">Mengetahui (jabatan)</Label>
              <Input id="st_tj" value={tahuJabatan} maxLength={150} onChange={(e) => setTahuJabatan(e.target.value)} />
            </FormGroup>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button color="primary" disabled={sibuk} onClick={() => simpan(true)}>
            {sibuk ? 'Menyimpan . . .' : 'Simpan & Unduh Word'}
          </Button>
          <Button color="primary" outline disabled={sibuk} onClick={() => simpan(false)}>
            Simpan
          </Button>
          <Button color="secondary" outline onClick={() => setBuka(false)}>
            Batal
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
};

SerahTerimaAsset.propTypes = {
  assetId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  asset: PropTypes.shape({
    name: PropTypes.string,
    responsible_list: PropTypes.arrayOf(PropTypes.shape({ employe_id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]), first_name: PropTypes.string })),
  }),
  permintaan: PropTypes.shape({ kunci: PropTypes.number, pihak1: PropTypes.string, pihak2: PropTypes.string }),
};
SerahTerimaAsset.defaultProps = { asset: null, permintaan: null };

export default SerahTerimaAsset;
