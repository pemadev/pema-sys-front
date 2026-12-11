import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Select from 'react-select';
import { Badge, Button, FormGroup, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader, Table } from 'reactstrap';
import useAxios from '../../hooks/useAxios';
import useAuth from '../../hooks/useAuth';
import { alert } from '../../components/atoms/Toast';
import { WARNA_STATUS, LABEL_STATUS } from './statusAsset';

const galat = (err) => err?.response?.data?.message || err.message;
const WARNA_PIN = { baik: '#198754', rusak: '#fd7e14', hilang: '#dc3545' };

const bacaBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

// Denah kantor: semua karyawan bisa melihat letak aset; PIC Aset menandai posisi unit aset
// yang berada di kantor (tidak dipegang karyawan) dengan mengeklik titik pada denah.
const DenahKantor = () => {
  const api = useAxios();
  const { auth } = useAuth();
  const navigate = useNavigate();
  const isPic = auth?.user.roles.includes('PicAsset');

  const [daftar, setDaftar] = useState([]);
  const [aktif, setAktif] = useState(null);
  const [detail, setDetail] = useState(null);
  const [unit, setUnit] = useState([]);
  const [pilih, setPilih] = useState(null);
  const [catatan, setCatatan] = useState('');
  const [pin, setPin] = useState(null); // id_child pin yang dibuka
  const [cari, setCari] = useState('');
  const [tambah, setTambah] = useState(false);
  const [namaBaru, setNamaBaru] = useState('');
  const [berkas, setBerkas] = useState(null);
  const [sibuk, setSibuk] = useState(false);

  const muatDaftar = (pilihId) =>
    api
      .get('dapi/inven/denah')
      .then((res) => {
        const d = res.data.data || [];
        setDaftar(d);
        setAktif((lama) => pilihId || (d.some((x) => x.id === lama) ? lama : d[0]?.id || null));
      })
      .catch((err) => alert('error', galat(err)));

  const muatDetail = (id) =>
    api
      .get(`dapi/inven/denah/${id}`)
      .then((res) => setDetail(res.data.data))
      .catch((err) => alert('error', galat(err)));

  const muatUnit = () => {
    if (!isPic) return;
    api
      .get('dapi/inven/denah/unit')
      .then((res) => setUnit(res.data.data || []))
      .catch((err) => alert('error', galat(err)));
  };

  useEffect(() => {
    muatDaftar();
    muatUnit();
  }, []);

  useEffect(() => {
    setPin(null);
    setPilih(null);
    if (aktif) muatDetail(aktif);
    else setDetail(null);
  }, [aktif]);

  const opsiUnit = useMemo(
    () =>
      unit.map((u) => ({
        value: u.id_child,
        label: `${u.asset_number} — ${u.name}${u.id_denah ? ' (sudah ditandai)' : ''}`,
      })),
    [unit],
  );

  const klikPeta = (e) => {
    setPin(null); // klik area kosong menutup kartu info
    if (!isPic || !pilih) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    api
      .post('dapi/inven/denah/tag', { id_denah: aktif, id_child: pilih.value, x, y, catatan: catatan.trim() || null })
      .then((res) => {
        alert('success', res.data.message);
        setPilih(null);
        setCatatan('');
        muatDetail(aktif);
        muatUnit();
        muatDaftar();
      })
      .catch((err) => alert('error', galat(err)));
  };

  const lepas = (t) => {
    api
      .post('dapi/inven/denah/untag', { id_child: t.id_child })
      .then((res) => {
        alert('success', res.data.message);
        setPin(null);
        muatDetail(aktif);
        muatUnit();
        muatDaftar();
      })
      .catch((err) => alert('error', galat(err)));
  };

  const simpanDenah = async () => {
    if (!berkas || namaBaru.trim().length < 2) return;
    setSibuk(true);
    try {
      const file = await bacaBase64(berkas);
      const res = await api.post('dapi/inven/denah/add', { nama: namaBaru.trim(), file });
      alert('success', res.data.message);
      setTambah(false);
      setNamaBaru('');
      setBerkas(null);
      muatDaftar(res.data.data.id);
    } catch (err) {
      alert('error', galat(err));
    } finally {
      setSibuk(false);
    }
  };

  const hapusDenah = () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Hapus denah ini beserta semua penanda aset di dalamnya?')) return;
    api
      .post('dapi/inven/denah/delete', { id: aktif })
      .then((res) => {
        alert('success', res.data.message);
        setAktif(null);
        muatDaftar();
        muatUnit();
      })
      .catch((err) => alert('error', galat(err)));
  };

  const renderTambah = () => {
    return (
      <Modal isOpen={tambah} toggle={() => setTambah(false)}>
        <ModalHeader toggle={() => setTambah(false)}>Tambah Denah Kantor</ModalHeader>
        <ModalBody>
          <FormGroup>
            <Label for="dn_nama">Nama Denah</Label>
            <Input id="dn_nama" value={namaBaru} maxLength={150} placeholder="Contoh: Lantai 1" onChange={(e) => setNamaBaru(e.target.value)} />
          </FormGroup>
          <FormGroup>
            <Label for="dn_file">Gambar Denah (PNG, JPG, atau WEBP; maksimal 8 MB)</Label>
            <Input id="dn_file" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setBerkas(e.target.files[0] || null)} />
          </FormGroup>
        </ModalBody>
        <ModalFooter>
          <Button color="primary" disabled={sibuk || !berkas || namaBaru.trim().length < 2} onClick={simpanDenah}>
            {sibuk ? 'Mengunggah . . .' : 'Simpan'}
          </Button>
        </ModalFooter>
      </Modal>
    );
  };

  const titik = detail?.titik || [];
  const q = cari.trim().toLowerCase();
  const tampil = titik.filter((t) => !q || t.asset_number.toLowerCase().includes(q) || t.name.toLowerCase().includes(q));
  const terbuka = titik.find((t) => t.id_child === pin);

  if (!daftar.length) {
    return (
      <div className="text-center py-5">
        <div className="aset-catatan mb-3">Belum ada denah kantor.</div>
        {isPic && (
          <Button color="dark" outline onClick={() => setTambah(true)}>
            Tambah Denah
          </Button>
        )}
        {renderTambah()}
      </div>
    );
  }

  return (
    <>
      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <Input type="select" className="aset-cari" value={aktif || ''} onChange={(e) => setAktif(Number(e.target.value))}>
          {daftar.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nama} ({d.jumlah_titik} aset)
            </option>
          ))}
        </Input>
        {isPic && (
          <>
            <Button color="dark" outline onClick={() => setTambah(true)}>
              Tambah Denah
            </Button>
            <Button color="danger" outline onClick={hapusDenah}>
              Hapus Denah
            </Button>
          </>
        )}
        <div className="ms-md-auto aset-catatan">
          {Object.keys(WARNA_PIN).map((k) => (
            <span key={k} className="me-3">
              <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: WARNA_PIN[k] }} /> {LABEL_STATUS[k]}
            </span>
          ))}
        </div>
      </div>

      {isPic && (
        <div className="aset-panel mb-3">
          <div className="aset-catatan mb-2">
            Hanya aset berlokasi &ldquo;Di kantor&rdquo; yang dapat ditandai. Pilih unit, lalu klik posisinya pada denah. Memilih unit yang sudah ditandai akan
            memindahkan posisinya.
          </div>
          <div className="d-flex flex-wrap gap-2">
            <div style={{ minWidth: 320, flex: 1 }}>
              <Select
                isClearable
                value={pilih}
                options={opsiUnit}
                onChange={setPilih}
                placeholder="Pilih unit aset yang akan ditandai"
                noOptionsMessage={() => 'Unit tidak ditemukan'}
              />
            </div>
            <Input className="aset-cari" value={catatan} maxLength={255} placeholder="Catatan posisi (opsional)" onChange={(e) => setCatatan(e.target.value)} />
          </div>
          {pilih && <div className="mt-2 text-primary">Klik pada denah untuk menaruh {pilih.label.split(' — ')[0]}.</div>}
        </div>
      )}

      {detail && !detail.denah.gambar && <div className="text-danger mb-2">Gambar denah tidak ditemukan di server. Hapus lalu unggah ulang.</div>}
      {detail?.denah.gambar && (
        <div role="presentation" className="aset-peta" style={{ cursor: isPic && pilih ? 'crosshair' : 'default' }} onClick={klikPeta}>
          <img src={detail.denah.gambar} alt={detail.denah.nama} style={{ width: '100%', display: 'block', userSelect: 'none' }} draggable={false} />
          {titik.map((t) => (
            <button
              key={t.id_child}
              type="button"
              title={`${t.asset_number} — ${t.name}`}
              onClick={(e) => {
                e.stopPropagation();
                setPin(t.id_child);
              }}
              className={`aset-pin${pin === t.id_child ? ' aktif' : ''}`}
              style={{ left: `${t.x}%`, top: `${t.y}%`, background: WARNA_PIN[t.status] || WARNA_PIN.baik }}
            />
          ))}
          {terbuka && (
            // kartu info seperti Google Maps: muncul di atas titik (di bawahnya bila titik dekat tepi atas)
            <div
              role="presentation"
              className={`aset-info ${terbuka.y < 42 ? 'bawah' : 'atas'} ${terbuka.x < 22 ? 'kiri' : terbuka.x > 78 ? 'kanan' : 'tengah'}`}
              style={{ left: `${terbuka.x}%`, top: `${terbuka.y}%` }}
              onClick={(e) => e.stopPropagation()}
            >
              <button type="button" className="aset-info-tutup" aria-label="Tutup" onClick={() => setPin(null)}>
                &times;
              </button>
              {terbuka.foto && <img className="aset-info-foto" src={`${process.env.REACT_APP_BASEURL}inven${terbuka.foto}`} alt={terbuka.name} />}
              <div className="aset-info-isi">
                <div className="aset-info-nama">{terbuka.name}</div>
                <div className="aset-info-nomor">{terbuka.asset_number}</div>
                <Badge color={WARNA_STATUS[terbuka.status] || 'secondary'}>{LABEL_STATUS[terbuka.status] || terbuka.status}</Badge>
                <dl className="aset-info-rincian">
                  {terbuka.penanggung_jawab?.length > 0 && (
                    <>
                      <dt>Penanggung jawab</dt>
                      <dd>{terbuka.penanggung_jawab.join(', ')}</dd>
                    </>
                  )}
                  {terbuka.lokasi && (
                    <>
                      <dt>Lokasi</dt>
                      <dd>{terbuka.lokasi}</dd>
                    </>
                  )}
                  {terbuka.catatan && (
                    <>
                      <dt>Catatan</dt>
                      <dd>{terbuka.catatan}</dd>
                    </>
                  )}
                </dl>
                <div className="aset-catatan">
                  Ditandai oleh {terbuka.dipasang_oleh}
                  {terbuka.waktu ? `, ${new Date(terbuka.waktu).toLocaleDateString('id-ID')}` : ''}
                </div>
                <div className="d-flex gap-2 mt-2">
                  <Button size="sm" color="primary" onClick={() => navigate(`/asset/${terbuka.id_parent}`)}>
                    Lihat Detail
                  </Button>
                  {isPic && (
                    <Button size="sm" color="danger" outline onClick={() => lepas(terbuka)}>
                      Lepas Penanda
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="aset-toolbar mt-4">
        <h6 className="mb-0">Aset pada denah ini ({titik.length})</h6>
        <Input type="search" className="aset-cari" placeholder="Cari nomor atau nama" value={cari} onChange={(e) => setCari(e.target.value)} />
      </div>
      <Table size="sm" hover responsive>
        <thead>
          <tr>
            <th>Nomor</th>
            <th>Nama</th>
            <th>Status</th>
            <th>Catatan</th>
          </tr>
        </thead>
        <tbody>
          {tampil.length === 0 && (
            <tr>
              <td colSpan={4} className="text-center text-muted">
                Belum ada aset yang ditandai
              </td>
            </tr>
          )}
          {tampil.map((t) => (
            <tr key={t.id_child} onClick={() => setPin(t.id_child)} style={{ cursor: 'pointer' }} className={pin === t.id_child ? 'table-active' : ''}>
              <td>{t.asset_number}</td>
              <td>{t.name}</td>
              <td>
                <Badge color={WARNA_STATUS[t.status] || 'secondary'}>{LABEL_STATUS[t.status] || t.status}</Badge>
              </td>
              <td>{t.catatan || '-'}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      {renderTambah()}
    </>
  );
};

export default DenahKantor;
