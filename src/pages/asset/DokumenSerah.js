import React from 'react';
import PropTypes from 'prop-types';
import { Button, FormGroup, Input, Label } from 'reactstrap';
import { alert } from '../../components/atoms/Toast';
import useAxios from '../../hooks/useAxios';
import useAuth from '../../hooks/useAuth';
import { unduhBuktiSerahDocx } from './bastDocx';

// Penanggung jawab dihapus -> wajib dokumen serah kembali; ditambah -> wajib dokumen serah terima.
// lama/baru: larik id karyawan (string).
export const bedaPenanggungJawab = (lama, baru) => {
  const l = (lama || []).map(String);
  const b = (baru || []).map(String);

  return { hapus: l.some((x) => !b.includes(x)), tambah: b.some((x) => !l.includes(x)) };
};

// untuk banyak aset sekaligus: [{ lama: [...] }, ...] terhadap satu daftar baru
export const bedaBanyak = (daftarLama, baru) => {
  const b = (baru || []).map(String);
  let hapus = false;
  let tambah = false;
  daftarLama.forEach((lama) => {
    const d = bedaPenanggungJawab(lama, b);
    hapus = hapus || d.hapus;
    tambah = tambah || d.tambah;
  });

  return { hapus, tambah };
};

// "//12//,//34//" -> ['12', '34']
export const idDariResponsible = (r) =>
  String(r || '')
    .split(',')
    .map((x) => x.replace(/\//g, '').trim())
    .filter(Boolean);

// pesan galat bila dokumen yang diwajibkan belum diunggah, atau null bila lengkap
export const dokumenKurang = (beda, dok) => {
  if (beda.hapus && !dok.kembali) return 'Penanggung jawab dihapus: unggah dokumen serah kembali';
  if (beda.tambah && !dok.terima) return 'Penanggung jawab ditambahkan: unggah dokumen serah terima';

  return null;
};

const BARIS_KOSONG = { nama: '', jumlah: 1, satuan: 'Unit', kondisi: 'Baik' };
const kelengkapanTerisi = (dok) => (dok.kelengkapan || []).filter((k) => String(k.nama).trim()).map((k) => ({ ...k, jumlah: Number(k.jumlah) || 1 }));

export const muatanDokumen = (beda, dok) => ({
  kelengkapan: kelengkapanTerisi(dok),
  dok_serah_kembali: beda.hapus ? dok.kembali?.data : undefined,
  dok_serah_terima: beda.tambah ? dok.terima?.data : undefined,
});

export const DOK_KOSONG = { kembali: null, terima: null, kelengkapan: [] };

const bacaBerkas = (e, kunci, dok, onChange) => {
  const f = e.target.files[0];
  if (!f) {
    onChange({ ...dok, [kunci]: null });
    return;
  }
  if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(f.type)) {
    alert('error', 'Dokumen harus berupa PDF atau foto (JPG/PNG/WEBP)');
    e.target.value = '';
    return;
  }
  if (f.size > 10 * 1024 * 1024) {
    alert('error', 'Ukuran dokumen maksimal 10 MB');
    e.target.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = () => onChange({ ...dok, [kunci]: { data: reader.result, nama: f.name } });
  reader.readAsDataURL(f);
};

const hariIni = () => new Date().toISOString().slice(0, 10);

// lama/baru: [{ value, label }]; asset: { name }; unit: nomor unit; barang: daftar barang (ubah massal)
// Bila diberikan, tombol unduh format dokumen (sudah berisi nama para pihak) muncul di bawah kolom unggah.
const DokumenSerah = ({ beda, dok, onChange, lama, baru, asset, unit, barang }) => {
  const api = useAxios();
  const { auth } = useAuth();
  if (!beda.hapus && !beda.tambah) return null;

  const dihapus = (lama || []).filter((l) => !(baru || []).some((b) => String(b.value) === String(l.value)));
  const ditambah = (baru || []).filter((b) => !(lama || []).some((l) => String(l.value) === String(b.value)));
  const bisaUnduh = !!asset || !!barang;
  const ubahBaris = (i, kolom, nilai) => onChange({ ...dok, kelengkapan: dok.kelengkapan.map((b, n) => (n === i ? { ...b, [kolom]: nilai } : b)) });

  const jabatan = (id) =>
    api
      .get(`dapi/inven/jabatan/${id}`)
      .then((res) => res.data.data?.jabatan || '')
      .catch(() => '');

  // format dokumen: serah kembali = pemegang lama -> PIC; serah terima = PIC -> pemegang baru
  const unduh = async (jenis, orang) => {
    const pic = { value: String(auth?.user.employe_id), label: auth?.user.first_name };
    const [p1, p2] = jenis === 'serah_kembali' ? [orang, pic] : [pic, orang];
    const [j1, j2, tahu] = await Promise.all([
      jabatan(p1.value),
      jabatan(p2.value),
      api
        .get('dapi/inven/mengetahui')
        .then((res) => res.data.data || {})
        .catch(() => ({})),
    ]);
    const data = {
      jenis,
      tanggal: hariIni(),
      pihak1_nama: p1.label,
      pihak1_jabatan: j1,
      pihak2_nama: p2.label,
      pihak2_jabatan: j2,
      unit: unit || [],
      barang: barang || undefined,
      kelengkapan: kelengkapanTerisi(dok),
      kondisi: 'Baik',
      mengetahui_nama: tahu.nama || '',
      mengetahui_jabatan: tahu.jabatan || '',
    };
    await unduhBuktiSerahDocx(data, asset?.name || 'Aset', `Bukti-${jenis === 'serah_kembali' ? 'Serah-Kembali' : 'Serah-Terima'}-${String(orang.label).replace(/[^A-Za-z0-9]+/g, '-')}`);
  };

  const tombolUnduh = (jenis, daftar) =>
    bisaUnduh && daftar.length > 0 ? (
      <div className="d-flex flex-wrap gap-2 mt-2">
        {daftar.map((o) => (
          <Button key={`${jenis}-${o.value}`} size="sm" color="secondary" outline onClick={() =>
              unduh(jenis, o).catch((err) => {
                // eslint-disable-next-line no-console
                console.error(err);
                alert('error', `Format dokumen gagal dibuat: ${err?.message || err}`);
              })
            }>
            Unduh format Word{daftar.length > 1 ? `: ${o.label}` : ''}
          </Button>
        ))}
      </div>
    ) : null;

  return (
    <div className="aset-panel mb-3">
      <div className="fw-semibold mb-1">Dokumen serah terima (wajib)</div>
      <div className="aset-catatan mb-2">Penanggung jawab berubah, jadi dokumen bukti harus diunggah. Unduh formatnya di bawah kolom unggah, cetak, tandatangani, lalu unggah.</div>
      <FormGroup>
        <Label className="d-block">Kelengkapan yang diserahkan (opsional, mis. tas, charger, mouse)</Label>
        {(dok.kelengkapan || []).map((b, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <div key={i} className="d-flex flex-wrap gap-2 mb-2">
            <Input style={{ flex: '2 1 150px' }} placeholder="Nama kelengkapan" value={b.nama} maxLength={150} onChange={(e) => ubahBaris(i, 'nama', e.target.value)} />
            <Input style={{ flex: '0 0 70px' }} type="number" min={1} value={b.jumlah} onChange={(e) => ubahBaris(i, 'jumlah', e.target.value)} />
            <Input style={{ flex: '0 0 80px' }} placeholder="Satuan" value={b.satuan} maxLength={30} onChange={(e) => ubahBaris(i, 'satuan', e.target.value)} />
            <Input style={{ flex: '1 1 90px' }} placeholder="Kondisi" value={b.kondisi} maxLength={50} onChange={(e) => ubahBaris(i, 'kondisi', e.target.value)} />
            <Button color="danger" outline onClick={() => onChange({ ...dok, kelengkapan: dok.kelengkapan.filter((_, n) => n !== i) })}>
              &times;
            </Button>
          </div>
        ))}
        <Button size="sm" outline onClick={() => onChange({ ...dok, kelengkapan: [...(dok.kelengkapan || []), { ...BARIS_KOSONG }] })}>
          + Tambah kelengkapan
        </Button>
        <div className="aset-catatan mt-1">Kelengkapan ikut tercetak pada format dokumen di bawah dan tersimpan pada berita acara.</div>
      </FormGroup>
      {beda.hapus && (
        <FormGroup>
          <Label for="dok_kembali">Dokumen serah kembali (penanggung jawab dihapus)</Label>
          <Input id="dok_kembali" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => bacaBerkas(e, 'kembali', dok, onChange)} />
          {dok.kembali && <div className="small text-success mt-1">Terlampir: {dok.kembali.nama}</div>}
          {tombolUnduh('serah_kembali', dihapus)}
        </FormGroup>
      )}
      {beda.tambah && (
        <FormGroup className="mb-0">
          <Label for="dok_terima">Dokumen serah terima (penanggung jawab ditambahkan)</Label>
          <Input id="dok_terima" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => bacaBerkas(e, 'terima', dok, onChange)} />
          {dok.terima && <div className="small text-success mt-1">Terlampir: {dok.terima.nama}</div>}
          {tombolUnduh('serah_terima', ditambah)}
        </FormGroup>
      )}
    </div>
  );
};

DokumenSerah.propTypes = {
  beda: PropTypes.shape({ hapus: PropTypes.bool, tambah: PropTypes.bool }).isRequired,
  dok: PropTypes.shape({
    kembali: PropTypes.shape({ nama: PropTypes.string }),
    terima: PropTypes.shape({ nama: PropTypes.string }),
    kelengkapan: PropTypes.arrayOf(PropTypes.shape({})),
  }).isRequired,
  onChange: PropTypes.func.isRequired,
  lama: PropTypes.arrayOf(PropTypes.shape({})),
  baru: PropTypes.arrayOf(PropTypes.shape({})),
  asset: PropTypes.shape({ name: PropTypes.string }),
  unit: PropTypes.arrayOf(PropTypes.string),
  barang: PropTypes.arrayOf(PropTypes.shape({})),
};
DokumenSerah.defaultProps = { lama: [], baru: [], asset: null, unit: [], barang: null };

export default DokumenSerah;
