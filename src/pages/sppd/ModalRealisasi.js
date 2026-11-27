import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import MaterialIcon from '@material/react-material-icon';
import { Modal, ModalBody, ModalHeader, ModalFooter, Button } from 'reactstrap';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { renderTimeViewClock } from '@mui/x-date-pickers/timeViewRenderers';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { alert } from '../../components/atoms/Toast';
import Loader from '../../layouts/loader/Loader';
import rupiah from '../../utils/rupiah';
import useAxios from '../../hooks/useAxios';
import { bacaBukti } from './bacaBukti';
import './ModalRealisasi.css';

// komponen biaya per tujuan, urut seperti tampil di form. Tiap komponen berisi beberapa baris (keterangan, jumlah, bukti); totalnya dijumlahkan otomatis.
const KOMPONEN = [
  { jenis: 'tiket', kolom: 'rill_tiket', judul: 'Tiket pesawat', ikon: 'flight', tambah: 'Tambah tiket', saran: ['Tiket pergi', 'Tiket pulang', 'Tiket transit'], contoh: 'mis. Tiket pergi' },
  { jenis: 'hotel', kolom: 'rill_hotel', judul: 'Hotel', ikon: 'hotel', tambah: 'Tambah hotel', saran: [], contoh: 'mis. Hotel Jakarta, 2 malam' },
  { jenis: 't_lokal', kolom: 'rill_t_lokal', judul: 'Transport lokal', ikon: 'local_taxi', tambah: 'Tambah nota', saran: [], contoh: 'mis. Taksi bandara - hotel' },
  { jenis: 't_umum', kolom: 'rill_t_umum', judul: 'Transport umum', ikon: 'directions_bus', tambah: 'Tambah nota', saran: [], contoh: 'mis. Kereta / bus' },
  { jenis: 'bbm', kolom: 'rill_bbm', judul: 'BBM', ikon: 'local_gas_station', tambah: 'Tambah bill', saran: [], contoh: 'mis. BBM perjalanan darat' },
];
// komponen yang bisa tidak ada pada pengajuan: BBM (tanpa uang BBM) dan tiket (tanpa tiket); dari awal 0 tanpa baris
const TANPA = {
  bbm: { ada: (t) => Number(t.bbm) > 0, ket: 'Pengajuan tanpa BBM' },
  tiket: { ada: (t) => Number(t.perlu_tiket) !== 0, ket: 'Pengajuan tanpa tiket' },
};
const urlBerkas = (path) => `${(process.env.REACT_APP_BASEURL || '').replace(/\/+$/, '')}/sppd/${path}`;
const MAKS_BUKTI = 100 * 1024 * 1024;
const MAKS_DOKUMEN_TIKET = 4;
const JENIS_BUKTI = ['image/png', 'image/jpeg', 'application/pdf'];
const TERIMA = 'image/png,image/jpeg,application/pdf';

const getBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
  });

// berkas yang baru dipilih (data URL) dibuka di tab baru lewat blob; berkas yang sudah tersimpan dibuka dari server
const bukaBerkas = (berkas) => {
  if (berkas.lama && !berkas.bukti) {
    window.open(urlBerkas(berkas.lama), '_blank', 'noopener');
    return;
  }
  const [kepala, isi] = String(berkas.bukti).split(',');
  const jenis = /data:(.*?);base64/.exec(kepala)?.[1] || 'application/octet-stream';
  const biner = atob(isi);
  const larik = new Uint8Array(biner.length);
  for (let n = 0; n < biner.length; n += 1) larik[n] = biner.charCodeAt(n);
  window.open(URL.createObjectURL(new Blob([larik], { type: jenis })), '_blank', 'noopener');
};

const adaBerkas = (f) => !!(f && (f.bukti || f.lama));

// kotak satu berkas: kosong (garis putus), terisi (hijau; lihat / ganti / hapus), atau wajib tapi belum ada (merah)
const KotakBerkas = ({ idInput, berkas, wajib, terima, onPilih, onHapus }) => {
  const ada = adaBerkas(berkas);

  return (
    <div className={`rl-berkas${ada ? ' terisi' : ''}${wajib && !ada ? ' wajib' : ''}`}>
      {ada ? (
        <>
          <MaterialIcon icon="task_alt" className="rl-berkas-ok" />
          <span className="rl-berkas-nama" title={berkas.nama}>
            {berkas.membaca ? 'Membaca bukti…' : berkas.nama}
          </span>
          <button type="button" className="rl-ikon" title="Lihat berkas" aria-label="Lihat berkas" onClick={() => bukaBerkas(berkas)}>
            <MaterialIcon icon="visibility" />
          </button>
          <button type="button" className="rl-ikon" title="Ganti berkas" aria-label="Ganti berkas" onClick={() => document.getElementById(idInput).click()}>
            <MaterialIcon icon="swap_horiz" />
          </button>
          <button type="button" className="rl-ikon hapus" title="Hapus berkas" aria-label="Hapus berkas" onClick={onHapus}>
            <MaterialIcon icon="close" />
          </button>
        </>
      ) : (
        <button type="button" className="rl-pilih" onClick={() => document.getElementById(idInput).click()}>
          <MaterialIcon icon="upload_file" />
          {berkas?.membaca ? 'Membaca bukti…' : wajib ? 'Pilih bukti (wajib)' : 'Pilih bukti'}
        </button>
      )}
      <input
        type="file"
        id={idInput}
        hidden
        accept={terima}
        onChange={(e) => {
          onPilih(e.target.files[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
};

KotakBerkas.propTypes = {
  idInput: PropTypes.string.isRequired,
  berkas: PropTypes.shape({ bukti: PropTypes.string, lama: PropTypes.string, nama: PropTypes.string, membaca: PropTypes.bool }),
  wajib: PropTypes.bool,
  terima: PropTypes.string,
  onPilih: PropTypes.func.isRequired,
  onHapus: PropTypes.func.isRequired,
};
KotakBerkas.defaultProps = { berkas: null, wajib: false, terima: TERIMA };

const ModalRealisasi = ({ modalRe, toggleRe, sppdDetail }) => {
  const [detailSppd, setDetailSppd] = useState();
  const [idSppd, setIdSppd] = useState();
  const [loading, setLoading] = useState(false);
  const [doc, setDoc] = useState('');
  const [docName, setDocName] = useState();
  const [docLama, setDocLama] = useState(null); // laporan yang sudah tersimpan (mode edit)
  const [sudahAda, setSudahAda] = useState(false);
  const [slotWaktu, setSlotWaktu] = useState([]); // faktor hari pertama/terakhir menurut jam (master_times)
  const [tujuan, setTujuan] = useState([]);
  const nomor = useRef(0);

  dayjs.locale('id');
  const api = useAxios();

  // berkas dan baris baru dengan kunci unik; baris tiket punya daftar dokumen tiket/invoice dan satu boarding pass
  const berkasBaru = (lama = null) => {
    nomor.current += 1;

    return { k: nomor.current, bukti: null, lama, nama: lama ? String(lama).split('/').pop() : null, membaca: false };
  };
  const baru = (jenis) => {
    nomor.current += 1;

    return { k: nomor.current, keterangan: '', jumlah: '', files: [berkasBaru()], ...(jenis === 'tiket' ? { boarding: berkasBaru() } : {}) };
  };

  useEffect(() => {
    if (modalRe && sppdDetail) {
      setIdSppd(sppdDetail.id);
      api.get(`dapi/sppd/pengajuan/${sppdDetail?.id}`).then((res) => {
        const { data } = res.data;
        setDetailSppd(data);
        setSudahAda(!!data?.realisasi);
        setDocLama(data?.realisasi?.doc_file || null);
        setSlotWaktu(data?.master_times || []);
        setDoc('');
        setDocName('');
        const tj = data?.tujuan_sppd || [];
        const tersimpanSemua = data?.realisasi_biaya || [];
        tj.forEach((t) => {
          // mode edit: waktu, rincian, dan berkas yang sudah tersimpan terisi kembali
          const rb = tersimpanSemua.find((x) => String(x.id_tujuan) === String(t.id));
          t.rill_wb = dayjs(rb?.rill_wb || t.waktu_berangkat);
          t.rill_wt = dayjs(rb?.rill_wt || t.waktu_kembali);
          const umum = (data?.proses_tiket || []).filter((x) => String(x.id_tujuan) === String(t.id) && x.file);
          t.rincian = {};
          KOMPONEN.forEach((kmp) => {
            const simpan = rb?.rincian?.[kmp.jenis] || [];
            if (simpan.length > 0) {
              t.rincian[kmp.jenis] = simpan.map((x, n) => {
                const baris = baru(kmp.jenis);
                baris.keterangan = x.keterangan || '';
                baris.jumlah = Number(x.jumlah) > 0 ? String(Number(x.jumlah)) : '';
                if (kmp.jenis === 'tiket') {
                  const jalur = [x.bukti, ...(rb.rincian.etiket || []).filter((e) => e.urut === x.urut).map((e) => e.bukti)].filter(Boolean);
                  baris.files = jalur.length ? jalur.map((p) => berkasBaru(p)) : [berkasBaru()];
                  const bp = (rb.rincian.boarding || []).find((e) => e.urut === x.urut);
                  baris.boarding = berkasBaru(bp?.bukti || null);
                  if (umum.length > 0) {
                    baris.dariUmum = true;
                    baris.berkasUmum = (umum[n] || umum[0]).file;
                  }
                } else {
                  baris.files = [berkasBaru(x.bukti || null)];
                }

                return baris;
              });
            } else if (rb && Number(rb[kmp.kolom]) > 0) {
              // realisasi lama tanpa rincian: total komponen menjadi satu baris (bukti perlu dilengkapi saat disimpan)
              t.rincian[kmp.jenis] = [{ ...baru(kmp.jenis), jumlah: String(Number(rb[kmp.kolom])) }];
            } else {
              t.rincian[kmp.jenis] = TANPA[kmp.jenis] && !TANPA[kmp.jenis].ada(t) ? [] : [baru(kmp.jenis)];
            }
          });
          // tiket yang sudah diupload divisi umum: tidak diunggah lagi di sini; barisnya terisi dari data divisi umum (keterangan dan harga), tetap bisa diedit
          if (umum.length > 0 && !(rb?.rincian?.tiket || []).length) {
            t.rincian.tiket = umum.map((x) => ({
              ...baru('tiket'),
              keterangan: `Tiket ${x.arah || ''}${x.keterangan ? ` - ${x.keterangan}` : ''}`.replace('  ', ' ').trim(),
              jumlah: Number(x.harga) > 0 ? String(Number(x.harga)) : '',
              dariUmum: true,
              berkasUmum: x.file,
            }));
          }
        });
        setTujuan(tj);
      });
    } else {
      setDetailSppd(null);
    }
  }, [modalRe, sppdDetail]);

  // tiket yang sudah diupload divisi umum untuk satu tujuan: tidak perlu diunggah lagi di realisasi
  const tiketUmum = (t) => (detailSppd?.proses_tiket || []).filter((x) => String(x.id_tujuan) === String(t?.id) && x.file);

  // ---- ubah daftar baris dan berkas
  const ubahTujuan = (i, patch) => setTujuan((lama) => lama.map((item, index) => (index === i ? { ...item, ...patch } : item)));
  const ubahDaftar = (i, jenis, fn) =>
    setTujuan((lama) => lama.map((item, index) => (index === i ? { ...item, rincian: { ...item.rincian, [jenis]: fn(item.rincian[jenis] || []) } } : item)));
  const ubahBaris = (i, jenis, k, patch) =>
    ubahDaftar(i, jenis, (daftar) => daftar.map((b) => (b.k === k ? { ...b, ...(typeof patch === 'function' ? patch(b) : patch) } : b)));
  const tambahBaris = (i, jenis) => ubahDaftar(i, jenis, (daftar) => [...daftar, baru(jenis)]);
  const hapusBaris = (i, jenis, k) => ubahDaftar(i, jenis, (daftar) => daftar.filter((b) => b.k !== k));
  // slot berkas: kunci berkas (angka) pada daftar dokumen, atau 'boarding'
  const ubahBerkas = (b, slot, patch) =>
    slot === 'boarding' ? { boarding: { ...b.boarding, ...patch } } : { files: b.files.map((f) => (f.k === slot ? { ...f, ...patch } : f)) };
  const tambahDokumen = (i, k) => ubahBaris(i, 'tiket', k, (b) => ({ files: [...b.files, berkasBaru()] }));
  const hapusBerkas = (i, jenis, k, slot) =>
    ubahBaris(i, jenis, k, (b) => {
      if (slot === 'boarding') return { boarding: berkasBaru() };
      if (b.files.length > 1) return { files: b.files.filter((f) => f.k !== slot) };

      return { files: [berkasBaru()] };
    });

  const pilihBerkas = (i, jenis, k, slot, file) => {
    if (!file) return;
    if (!JENIS_BUKTI.includes(file.type)) {
      alert('error', 'Bukti harus berupa JPG, PNG, atau PDF');
      return;
    }
    if (file.size > MAKS_BUKTI) {
      alert('error', 'Ukuran bukti maksimal 100 MB');
      return;
    }
    getBase64(file).then((hasil) => ubahBaris(i, jenis, k, (b) => ubahBerkas(b, slot, { bukti: hasil, lama: null, nama: file.name, membaca: true })));
    // total dibaca dari tiket/invoice dan bukti lainnya; boarding pass hanya dibaca namanya (maskapai dan rute).
    // Hanya mengisi kolom yang masih kosong (atau yang sebelumnya terisi otomatis); hasilnya tetap bisa diedit
    bacaBukti(file, slot === 'boarding' ? 'boarding' : jenis).then((baca) => {
      ubahBaris(i, jenis, k, (b) => ({
        ...ubahBerkas(b, slot, { membaca: false }),
        ...(baca.jumlah !== null && (!b.jumlah || b.otoJumlah) ? { jumlah: String(baca.jumlah), otoJumlah: true } : {}),
        ...(baca.keterangan && (!b.keterangan || b.otoKeterangan) ? { keterangan: baca.keterangan, otoKeterangan: true } : {}),
      }));
      if (baca.dibaca) {
        const hasil = [baca.keterangan, baca.jumlah !== null ? rupiah(baca.jumlah) : null].filter(Boolean).join(' - ');
        alert('info', `Terbaca: ${hasil}. Periksa kembali.`);
      } else {
        alert('info', baca.alasan || 'Isi jumlah dan keterangan manual.');
      }
    });
  };

  // ---- uang makan & uang saku mengikuti tanggal aktual (rumus sama dengan perhitungan realisasi di server):
  // hari dihitung = (selisih hari - 1) + faktor jam berangkat + faktor jam tiba; biaya = tarif x hari dihitung x porsi PEMA
  const faktorJam = (waktu, kolom) => {
    // per menit (detik 0): tarif jam di master_times punya celah antar-slot pada hitungan detik, mis. 17:00:30
    const jam = dayjs(waktu).format('HH:mm:00');
    const slot = slotWaktu.find((x) => x.start <= jam && x.end >= jam);

    return slot ? Number(slot[kolom]) : null;
  };
  const hitungHarian = (t) => {
    const wb = dayjs(t.rill_wb);
    const wt = dayjs(t.rill_wt);
    if (!wb.isValid() || !wt.isValid()) return { galat: 'Isi waktu berangkat dan tiba kembali.' };
    if (wt.isBefore(wb)) return { galat: 'Waktu tiba kembali lebih awal dari waktu berangkat.' };
    const faktorBerangkat = faktorJam(wb, 'rate_pergi');
    const faktorTiba = faktorJam(wt, 'rate_pulang');
    if (faktorBerangkat === null || faktorTiba === null) return { galat: 'Tarif jam berangkat/tiba belum tersedia.' };
    const selisih = wt.startOf('day').diff(wb.startOf('day'), 'day');
    const hari = selisih - 1 + faktorBerangkat + faktorTiba;
    const biaya = (tarif, porsi) => (Number(tarif) || 0) * hari * ((Number(porsi) || 0) / 100);

    return { wb, wt, selisih, faktorBerangkat, faktorTiba, hari, um: biaya(t.rate_um, t.p_um), us: biaya(t.rate_us, t.p_us) };
  };

  // uang muka per tujuan: termin yang sudah dikirim (ada bukti transfer) dan yang belum
  const terminUangMuka = (t) => t.rincian_uang_muka?.termin || [];
  const uangMukaTerkirim = (t) => terminUangMuka(t).filter((x) => x.bukti).reduce((a, x) => a + (Number(x.jumlah) || 0), 0);
  const uangMukaRencana = (t) => terminUangMuka(t).reduce((a, x) => a + (Number(x.jumlah) || 0), 0);

  // ---- total otomatis
  const subtotal = (t, jenis) => (t.rincian?.[jenis] || []).reduce((a, b) => a + (Number(b.jumlah) || 0), 0);
  const totalTujuan = (t) => {
    const harian = hitungHarian(t);

    return KOMPONEN.reduce((a, kmp) => a + subtotal(t, kmp.jenis), 0) + (harian.galat ? 0 : harian.um + harian.us);
  };
  const totalSemua = tujuan.reduce((a, t) => a + totalTujuan(t), 0);
  const totalTiket = tujuan.reduce((a, t) => a + subtotal(t, 'tiket'), 0);
  const totalTerkirim = tujuan.reduce((a, t) => a + uangMukaTerkirim(t), 0);
  // selisih seperti di lembar realisasi: biaya aktual dikurangi tiket (dibayar ke vendor) dan uang muka; positif = kurang dibayar, negatif = kelebihan uang muka
  const selisih = totalSemua - totalTiket - totalTerkirim;

  // baris tiket yang terisi: jumlah, atau salah satu berkas
  const barisTiketAktif = (t) => (t.rincian.tiket || []).filter((b) => Number(b.jumlah) > 0 || b.files.some(adaBerkas) || adaBerkas(b.boarding));
  const barisAktif = (t, jenis) => (t.rincian[jenis] || []).filter((b) => Number(b.jumlah) > 0 || b.files.some(adaBerkas));

  // ---- pemeriksaan sebelum kirim (sama dengan aturan server)
  const periksa = (t) => {
    const adaUmum = tiketUmum(t).length > 0;
    // tiket: tiap baris berjumlah > 0 butuh dokumen tiket/invoice dan boarding pass (tidak perlu bila tiket sudah diupload divisi umum)
    const tiket = barisTiketAktif(t);
    for (let n = 0; n < tiket.length; n += 1) {
      const b = tiket[n];
      if (!(Number(b.jumlah) > 0)) return 'Isi jumlah tiket untuk berkas yang diunggah';
      if (!adaUmum && !b.files.some(adaBerkas)) return 'Tiket / invoice wajib diunggah';
      if (!adaUmum && !adaBerkas(b.boarding)) return 'Boarding pass wajib diunggah';
    }
    const lain = KOMPONEN.filter((kmp) => kmp.jenis !== 'tiket');
    for (let n = 0; n < lain.length; n += 1) {
      const { jenis, judul } = lain[n];
      const baris = barisAktif(t, jenis);
      if (baris.some((b) => !(Number(b.jumlah) > 0))) return `Isi jumlah ${judul.toLowerCase()} untuk bukti yang diunggah`;
      if (baris.some((b) => !adaBerkas(b.files[0]))) return `Bukti ${judul.toLowerCase()} wajib diunggah`;
    }

    return null;
  };

  const pilihDoc = (file) => {
    if (!file) return;
    if (file.type !== 'application/pdf') {
      alert('error', 'Laporan harus berupa PDF');
      return;
    }
    setDocName(file.name);
    getBase64(file).then(setDoc);
  };

  // data kirim satu berkas: isi baru, atau berkas lama yang dipertahankan
  const kirimBerkas = (f) => ({ bukti: f?.bukti || null, bukti_lama: !f?.bukti && f?.lama ? f.lama : null });

  const submit = async () => {
    for (let i = 0; i < tujuan.length; i += 1) {
      const galat = periksa(tujuan[i]);
      if (galat) {
        alert('error', `${galat} (tujuan "${tujuan[i].detail_tujuan}")`);
        return;
      }
    }
    if (doc === '' && !docLama) {
      alert('error', 'Unggah laporan dan dokumen pendukung terlebih dahulu !');
      return;
    }
    setLoading(true);
    const dikirim = tujuan.map((t) => {
      const tiket = barisTiketAktif(t);

      return {
        id: t.id,
        rill_wb: dayjs(t.rill_wb).second(0).format('YYYY-MM-DD HH:mm:ss'),
        rill_wt: dayjs(t.rill_wt).second(0).format('YYYY-MM-DD HH:mm:ss'),
        // total per komponen juga dikirim (dipakai bila server belum punya tabel rincian)
        ...Object.fromEntries(KOMPONEN.map((kmp) => [kmp.kolom, subtotal(t, kmp.jenis)])),
        rincian: {
          // satu baris tiket: dokumen tiket/invoice pertama + jumlah, dokumen tambahan, dan boarding pass; dipasangkan menurut nomor barisnya
          tiket: tiket.map((b) => ({ keterangan: b.keterangan, jumlah: Number(b.jumlah) || 0, ...kirimBerkas(b.files.filter(adaBerkas)[0]) })),
          etiket: tiket.flatMap((b, idx) => b.files.filter(adaBerkas).slice(1).map((f) => ({ baris: idx + 1, keterangan: b.keterangan, ...kirimBerkas(f) }))),
          boarding: tiket.map((b, idx) => ({ baris: idx + 1, keterangan: b.keterangan, ...kirimBerkas(b.boarding) })),
          ...Object.fromEntries(
            KOMPONEN.filter((kmp) => kmp.jenis !== 'tiket').map((kmp) => [
              kmp.jenis,
              barisAktif(t, kmp.jenis).map((b) => ({ keterangan: b.keterangan, jumlah: Number(b.jumlah) || 0, ...kirimBerkas(b.files[0]) })),
            ]),
          ),
        },
      };
    });
    await api
      .post(`dapi/sppd/pengajuan/realisasi`, { doc_file: doc, tujuan_realisasi: dikirim, id_sppd: idSppd })
      .then((res) => {
        if (res.data.success) {
          alert('success', sudahAda ? 'Realisasi SPPD berhasil diperbarui' : 'Realisasi SPPD Berhasil');
          toggleRe();
          setDoc('');
          setDocName('');
        }
        setLoading(false);
      })
      .catch((err) => {
        alert('error', `${err.response?.data?.message || err.message}`);
        setLoading(false);
      });
  };

  // satu komponen biaya: judul kolom, baris rincian (sejajar), tombol tambah, subtotal
  const renderKomponen = (t, i, kmp) => {
    const tanpa = TANPA[kmp.jenis] && !TANPA[kmp.jenis].ada(t);
    const daftar = t.rincian?.[kmp.jenis] || [];
    const umum = kmp.jenis === 'tiket' ? tiketUmum(t) : [];
    const tiket = kmp.jenis === 'tiket';

    const kolomKeterangan = (b, n) => (
      <TextField
        size="small"
        placeholder={kmp.contoh}
        value={b.keterangan}
        onChange={(e) => ubahBaris(i, kmp.jenis, b.k, { keterangan: e.target.value, otoKeterangan: false })}
        helperText={b.otoKeterangan ? 'Terbaca otomatis, periksa' : ''}
        inputProps={{ maxLength: 150, 'aria-label': `Keterangan ${kmp.judul} ${n + 1}`, list: kmp.saran.length ? `saran-${kmp.jenis}` : undefined }}
      />
    );
    const kolomJumlah = (b, n) => (
      <TextField
        size="small"
        type="number"
        placeholder="0"
        value={b.jumlah}
        onChange={(e) => ubahBaris(i, kmp.jenis, b.k, { jumlah: e.target.value, otoJumlah: false })}
        helperText={b.otoJumlah ? 'Terbaca otomatis, periksa' : ''}
        InputProps={{ startAdornment: <InputAdornment position="start">Rp</InputAdornment>, inputProps: { min: 0, 'aria-label': `Jumlah ${kmp.judul} ${n + 1}` } }}
      />
    );
    const tombolHapus = (b, n) => (
      <button type="button" className="rl-hapus-baris" aria-label={`Hapus baris ${n + 1}`} title="Hapus baris" onClick={() => hapusBaris(i, kmp.jenis, b.k)}>
        <MaterialIcon icon="delete_outline" />
      </button>
    );

    return (
      <div className="rl-komponen" key={kmp.jenis}>
        <div className="rl-komponen-kepala">
          <span className="rl-komponen-judul">
            <MaterialIcon icon={kmp.ikon} />
            {kmp.judul}
            {umum.length > 0 ? (
              <span className="rl-tanda-umum">
                <MaterialIcon icon="verified" /> Sudah diupload divisi umum
              </span>
            ) : null}
          </span>
          <span className="rl-komponen-total">{rupiah(subtotal(t, kmp.jenis))}</span>
        </div>

        {tanpa && daftar.length === 0 ? <div className="rl-tanpa">{TANPA[kmp.jenis].ket}, terisi 0 otomatis.</div> : null}
        {umum.length > 0 ? (
          <div className="rl-info-umum">
            <MaterialIcon icon="verified" />
            <span>Tiket sudah diupload divisi umum ({umum.length} berkas), tidak perlu diunggah lagi di sini. Jumlah terisi dari data divisi umum dan bisa diedit.</span>
          </div>
        ) : null}

        {daftar.length > 0 ? (
          <div className={`rl-kolom-judul${tiket ? ' tiket' : ''}`} aria-hidden="true">
            <span>Keterangan</span>
            <span>Jumlah</span>
            {tiket ? null : <span>Bukti</span>}
            <span />
          </div>
        ) : null}

        {daftar.map((b, n) => (
          <div className={`rl-rincian${tiket ? ' tiket' : ''}`} key={b.k}>
            {kolomKeterangan(b, n)}
            {kolomJumlah(b, n)}
            {tiket ? null : (
              <KotakBerkas
                idInput={`bukti-${kmp.jenis}-${i}-${b.k}`}
                berkas={b.files[0]}
                wajib={Number(b.jumlah) > 0}
                onPilih={(file) => pilihBerkas(i, kmp.jenis, b.k, b.files[0].k, file)}
                onHapus={() => hapusBerkas(i, kmp.jenis, b.k, b.files[0].k)}
              />
            )}
            {tombolHapus(b, n)}

            {tiket && b.dariUmum ? (
              <div className="rl-tanda-baris">
                <MaterialIcon icon="task_alt" />
                <span>Tiket sudah diupload divisi umum</span>
                {b.berkasUmum ? (
                  <a href={urlBerkas(b.berkasUmum)} target="_blank" rel="noopener noreferrer">
                    Lihat tiket
                  </a>
                ) : null}
              </div>
            ) : null}
            {tiket && umum.length === 0 ? (
              <div className="rl-tiket-berkas">
                <div className="rl-blok">
                  <span className="rl-blok-judul">Tiket / invoice</span>
                  {b.files.map((f) => (
                    <KotakBerkas
                      key={f.k}
                      idInput={`bukti-tiket-${i}-${b.k}-${f.k}`}
                      berkas={f}
                      wajib={Number(b.jumlah) > 0 && !b.files.some(adaBerkas)}
                      onPilih={(file) => pilihBerkas(i, 'tiket', b.k, f.k, file)}
                      onHapus={() => hapusBerkas(i, 'tiket', b.k, f.k)}
                    />
                  ))}
                  {b.files.length < MAKS_DOKUMEN_TIKET ? (
                    <button type="button" className="rl-tambah-kecil" onClick={() => tambahDokumen(i, b.k)}>
                      <MaterialIcon icon="add" /> Tambah dokumen / gambar (bila di tiket tidak tertera total)
                    </button>
                  ) : null}
                </div>
                <div className="rl-blok">
                  <span className="rl-blok-judul">Boarding pass</span>
                  <KotakBerkas
                    idInput={`bukti-boarding-${i}-${b.k}`}
                    berkas={b.boarding}
                    wajib={Number(b.jumlah) > 0}
                    onPilih={(file) => pilihBerkas(i, 'tiket', b.k, 'boarding', file)}
                    onHapus={() => hapusBerkas(i, 'tiket', b.k, 'boarding')}
                  />
                </div>
              </div>
            ) : null}
          </div>
        ))}
        {kmp.saran.length ? (
          <datalist id={`saran-${kmp.jenis}`}>
            {kmp.saran.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        ) : null}

        <Button type="button" size="sm" color="primary" outline className="rl-tambah" onClick={() => tambahBaris(i, kmp.jenis)}>
          <MaterialIcon icon="add" /> {kmp.tambah}
        </Button>
      </div>
    );
  };

  // uang makan dan uang saku sesuai tanggal yang diinput (berubah otomatis saat tanggal diubah)
  const renderHarian = (t) => {
    const h = hitungHarian(t);
    const persen = (x) => `${Math.round(x * 100)}%`;
    // rincian per tanggal, ikut berubah saat tanggal/jam diubah
    const barisHarian = [];
    let satuUm = 0;
    let satuUs = 0;
    if (!h.galat) {
      satuUm = (Number(t.rate_um) || 0) * ((Number(t.p_um) || 0) / 100);
      satuUs = (Number(t.rate_us) || 0) * ((Number(t.p_us) || 0) / 100);
      const tgl = (d) => d.locale('id').format('ddd, DD MMM YYYY');
      if (h.selisih === 0) barisHarian.push({ tgl: tgl(h.wb), ket: 'Berangkat & tiba', faktor: h.faktorBerangkat + h.faktorTiba - 1 });
      else {
        for (let n = 0; n <= h.selisih; n += 1) {
          const d = h.wb.startOf('day').add(n, 'day');
          if (n === 0) barisHarian.push({ tgl: tgl(d), ket: `Berangkat ${h.wb.format('HH:mm')}`, faktor: h.faktorBerangkat });
          else if (n === h.selisih) barisHarian.push({ tgl: tgl(d), ket: `Tiba ${h.wt.format('HH:mm')}`, faktor: h.faktorTiba });
          else barisHarian.push({ tgl: tgl(d), ket: 'Hari penuh', faktor: 1 });
        }
      }
    }

    return (
      <>
        <div className="rl-judul-bagian">Uang makan &amp; uang saku (sesuai tanggal)</div>
        {h.galat ? (
          <div className="rl-tanpa">{h.galat}</div>
        ) : (
          <div className="rl-panel">
            <div className="rl-hari">
              <span>
                <small>Periode</small>
                <strong>{h.selisih + 1} hari</strong>
              </span>
              <span>
                <small>Hari pertama · {h.wb.format('HH:mm')}</small>
                <strong>{persen(h.faktorBerangkat)}</strong>
              </span>
              <span>
                <small>Hari tengah</small>
                <strong>{h.selisih > 1 ? `${h.selisih - 1} hari × 100%` : '-'}</strong>
              </span>
              <span>
                <small>Hari terakhir · {h.wt.format('HH:mm')}</small>
                <strong>{persen(h.faktorTiba)}</strong>
              </span>
              <span className="rl-hari-total">
                <small>Hari dihitung</small>
                <strong>{Number(h.hari.toFixed(2))} hari</strong>
              </span>
            </div>
            <table className="rl-tabel-biaya">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Keterangan</th>
                  <th className="kanan">Porsi hari</th>
                  <th className="kanan">Uang makan</th>
                  <th className="kanan">Uang saku</th>
                </tr>
              </thead>
              <tbody>
                {barisHarian.map((x) => (
                  <tr key={x.tgl}>
                    <td>{x.tgl}</td>
                    <td>{x.ket}</td>
                    <td className="kanan">{persen(x.faktor)}</td>
                    <td className="kanan">{rupiah(satuUm * x.faktor)}</td>
                    <td className="kanan">{rupiah(satuUs * x.faktor)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>
                    <strong>Total ({Number(h.hari.toFixed(2))} hari)</strong>
                    <small className="d-block">
                      Tarif {rupiah(Number(t.rate_um) || 0)} / {rupiah(Number(t.rate_us) || 0)} per hari · porsi PEMA {Number(t.p_um) || 0}% / {Number(t.p_us) || 0}%
                    </small>
                  </td>
                  <td />
                  <td className="kanan">
                    <strong>{rupiah(h.um)}</strong>
                  </td>
                  <td className="kanan">
                    <strong>{rupiah(h.us)}</strong>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </>
    );
  };

  // uang muka yang sudah dikirim ke pelaksana untuk tujuan ini (per termin)
  const renderUangMuka = (t) => {
    const termin = terminUangMuka(t);
    if (termin.length === 0) return null;

    return (
      <>
        <div className="rl-judul-bagian">Uang muka</div>
        <div className="rl-panel">
          <ul className="rl-termin">
            {termin.map((x) => (
              <li key={`${x.id_tujuan}-${x.no}`} className={x.bukti ? 'terkirim' : ''}>
                <MaterialIcon icon={x.bukti ? 'task_alt' : 'schedule'} />
                <span className="rl-termin-teks">
                  Termin {x.no} · {x.keterangan}
                  <small>
                    {x.bukti
                      ? `Terkirim ${dayjs(x.bukti.tgl_upload).locale('id').format('DD MMM YYYY')}`
                      : x.aktual
                        ? 'Ditunda, dibayar sesuai aktual'
                        : `Jadwal ${dayjs(x.tgl_bayar).locale('id').format('DD MMM YYYY')} · belum dikirim`}
                  </small>
                </span>
                <strong>{rupiah(Number(x.jumlah) || 0)}</strong>
              </li>
            ))}
          </ul>
          <div className="rl-termin-total">
            <span>Uang muka terkirim</span>
            <strong>
              {rupiah(uangMukaTerkirim(t))} <small>dari {rupiah(uangMukaRencana(t))}</small>
            </strong>
          </div>
        </div>
      </>
    );
  };

  return (
    <Modal isOpen={modalRe} toggle={toggleRe} size="lg" scrollable centered className="modal-realisasi">
      <ModalHeader toggle={toggleRe}>
        {sudahAda ? 'Edit Realisasi SPPD' : 'Form Realisasi SPPD'}
        {detailSppd?.nomor_sppd ? <small className="rl-nomor">{String(detailSppd.nomor_sppd).replaceAll('ST', 'SPPD')}</small> : null}
      </ModalHeader>
      {detailSppd ? (
        <ModalBody>
          <div className="rl-catatan">
            <MaterialIcon icon="info" />
            <span>
              Isi rincian biaya aktual setiap tujuan beserta buktinya. Satu komponen boleh punya beberapa baris (misalnya tiket pergi, pulang, dan transit); total
              dihitung otomatis. Setelah bukti diunggah, jumlah dan keterangan terisi otomatis dan bisa diedit. Berkas yang sudah diunggah bisa dilihat dengan ikon mata.
              {sudahAda ? ' Realisasi ini sudah pernah disimpan; berkas lama tetap dipakai kecuali Anda menggantinya.' : ''}
            </span>
          </div>

          {tujuan.map((t, i) => (
            <section className="rl-kartu" key={t.id}>
              <header className="rl-kepala">
                <span className="rl-no">{i + 1}</span>
                <div className="rl-kepala-teks">
                  <h6>{t.detail_tujuan}</h6>
                  <p>{t.categori_sppd || t.kategori || 'Tujuan perjalanan dinas'}</p>
                </div>
                <div className="rl-subtotal">
                  <small>Total aktual</small>
                  <strong>{rupiah(totalTujuan(t))}</strong>
                </div>
              </header>

              <div className="rl-isi">
                <div className="rl-judul-bagian">Waktu pelaksanaan</div>
                <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="id">
                  <div className="rl-grid">
                    <DateTimePicker
                      label="Berangkat (aktual)"
                      ampm={false}
                      value={t.rill_wb}
                      onChange={(e) => ubahTujuan(i, { rill_wb: e })}
                      slotProps={{ textField: { fullWidth: true, size: 'small' } }}
                      viewRenderers={{ hours: renderTimeViewClock, minutes: renderTimeViewClock }}
                    />
                    <DateTimePicker
                      label="Tiba kembali (aktual)"
                      ampm={false}
                      value={t.rill_wt}
                      onChange={(e) => ubahTujuan(i, { rill_wt: e })}
                      slotProps={{ textField: { fullWidth: true, size: 'small' } }}
                      viewRenderers={{ hours: renderTimeViewClock, minutes: renderTimeViewClock }}
                    />
                  </div>
                </LocalizationProvider>

                {renderHarian(t)}
                {renderUangMuka(t)}

                <div className="rl-judul-bagian">Rincian biaya aktual &amp; bukti</div>
                {KOMPONEN.map((kmp) => renderKomponen(t, i, kmp))}
              </div>
            </section>
          ))}

          <section className="rl-kartu">
            <header className="rl-kepala">
              <span className="rl-no">
                <MaterialIcon icon="description" />
              </span>
              <div className="rl-kepala-teks">
                <h6>Laporan &amp; dokumen pendukung</h6>
                <p>Laporan perjalanan dinas dan dokumen pendukung lainnya (PDF)</p>
              </div>
            </header>
            <div className="rl-isi">
              <div className="rl-rincian laporan">
                <KotakBerkas
                  idInput="bukti-laporan"
                  berkas={doc ? { bukti: doc, nama: docName } : docLama ? { lama: docLama, nama: `Laporan tersimpan (${String(docLama).split('/').pop()})` } : null}
                  wajib
                  terima="application/pdf"
                  onPilih={pilihDoc}
                  onHapus={() => {
                    setDoc('');
                    setDocName('');
                    setDocLama(null);
                  }}
                />
              </div>
            </div>
          </section>
        </ModalBody>
      ) : (
        <Loader />
      )}
      <ModalFooter className="rl-footer">
        <div className="rl-rekap">
          <div className="rl-total">
            <small>Total biaya aktual</small>
            <strong>{rupiah(totalSemua)}</strong>
          </div>
          <div className="rl-total">
            <small>Uang muka terkirim</small>
            <strong>{rupiah(totalTerkirim)}</strong>
          </div>
          <div className="rl-total" title="Biaya aktual dikurangi tiket (dibayar ke vendor) dan uang muka terkirim. Positif = kurang dibayar, negatif = kelebihan uang muka.">
            <small>Selisih</small>
            <strong className={selisih < 0 ? 'minus' : 'plus'}>{rupiah(selisih)}</strong>
          </div>
        </div>
        <Button color="primary" className="rl-kirim" onClick={submit} disabled={loading || !detailSppd}>
          {loading ? 'Menyimpan...' : sudahAda ? 'Simpan perubahan' : 'Submit realisasi'}
        </Button>
      </ModalFooter>
    </Modal>
  );
};

ModalRealisasi.propTypes = {
  modalRe: PropTypes.bool,
  toggleRe: PropTypes.func,
  sppdDetail: PropTypes.object,
};

export default ModalRealisasi;
