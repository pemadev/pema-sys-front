import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import DataTable from 'react-data-table-component';
import { Alert, Badge, Button, Input, Modal, ModalBody, ModalFooter, ModalHeader } from 'reactstrap';
import { confirmAlert } from 'react-confirm-alert';
import 'react-confirm-alert/src/react-confirm-alert.css';
import useAuth from '../../hooks/useAuth';
import useAxios from '../../hooks/useAxios';
import { alert } from '../../components/atoms/Toast';
import PilihTahun from '../../components/atoms/PilihTahun';
import TombolExcel from '../../components/atoms/TombolExcel';
import { daftarTahun, formatTanggal, saringTahun, tahunBerjalan, tanggalValid } from '../../utils/tahun';
import { lebarKolomTombol } from '../../utils/lebarTombol';
import { pasKolom, pasKolomRapat } from '../../utils/lebarKolom';
import { setelanTabel } from '../../utils/setelanTabel';
import AksiBaris from './AksiBaris';
import { labelLangkahSingkat } from './labelLangkah';
import ModalBatalEkstend from './ModalBatalEkstend';
import './style.scss';
import './ListPengajuan.css';

const LABEL_SUMBER_TIKET = {
  umum: 'Diupload divisi umum',
  mandiri: 'Dipesan mandiri',
  // nilai lama, hanya untuk menampilkan data yang diproses sebelum perubahan ini
  tidak_ada: 'Tidak ada tiket',
  pelaksana: 'Diupload pelaksana',
  admin: 'Diupload admin pengaju',
};

// kolom selebar isinya (tanpa melar mengisi ruang kosong); hanya kolom teks panjang yang menampung sisa ruang
const KOLOM_LUWES = ['Pelaksana', 'Tujuan SPPD'];

// kelompok SPPD pada tab Pengajuan (berlaku untuk "yang saya ajukan" dan "yang tim ajukan")
const GRUP = [
  // [kunci, label penuh, label singkat untuk layar yang lebih sempit]
  ['semua', 'Semua', 'Semua'],
  ['menunggu', 'Menunggu approval', 'Menunggu'],
  ['approved', 'Approved', 'Approved'],
  ['ditolak', 'SPPD ditolak', 'Ditolak'],
  ['realisasi', 'Menunggu approval realisasi', 'Approval realisasi'],
  ['realisasi_ditolak', 'Realisasi ditolak', 'Realisasi ditolak'],
  ['selesai', 'Selesai', 'Selesai'],
  ['void', 'Void', 'Void'],
];
// jenis proses pada tab PERLU DIPROSES (nilai type_proses dari server): label yang dibaca pengguna divisi umum dan keuangan
const LABEL_PROSES = {
  uangmuka: { label: 'Uang muka', warna: 'primary' },
  realisasi: { label: 'Realisasi', warna: 'success' },
  pemesanan_tiket: { label: 'Tiket', warna: 'info' },
};
const jenisProses = (row) => (LABEL_PROSES[row?.type_proses] || {}).label || '';

// pengajuan extend / Hotel 30% yang masih menunggu approval pada SPPD yang sudah di-approve
const menungguExtend = (r) => Number(r.extend_menunggu) > 0;
const menungguHotel = (r) => Number(r.hotel30_menunggu) > 0;
const ditolakExtend = (r) => Number(r.extend_ditolak) > 0;
const ditolakHotel = (r) => Number(r.hotel30_ditolak) > 0;
// anak dari kelompok "Sudah di-approve"
const SUB_APPROVED = [
  ['semua', 'Semua'],
  ['extend', 'Menunggu approval extend'],
  ['hotel', 'Menunggu approval hotel 30%'],
  ['extend_ditolak', 'Extend ditolak'],
  ['hotel_ditolak', 'Hotel 30% ditolak'],
];
// ringkasan status di bawah nomor ST: SPPD, realisasi, Hotel 30% dan extend (dua yang terakhir hanya bila ada pengajuan)
export const NADA = { success: 'sel-st-ok', warning: 'sel-st-tunggu', danger: 'sel-st-tolak', muted: 'sel-st-kosong', dark: 'sel-st-void' };
const LABEL_REALISASI = { under_review: 'Under Review', verified: 'Verified', rejected: 'Rejected' };
export const barisStatus = (r) => {
  const sppd = r.void
    ? ['SPPD', 'Void', 'dark']
    : r.current_status === 'signed'
    ? ['SPPD', 'Approved', 'success']
    : r.current_status === 'rejected'
    ? ['SPPD', 'Rejected', 'danger']
    : ['SPPD', 'Under Review', 'warning'];
  const real = r.realisasi_status
    ? ['Realisasi', LABEL_REALISASI[r.realisasi_status] || r.realisasi_status, r.realisasi_status === 'rejected' ? 'danger' : r.realisasi_status === 'verified' ? 'success' : 'warning']
    : ['Realisasi', 'Belum ada', 'muted'];
  const hasil = [sppd, real];
  if (Number(r.jumlah_hotel30) > 0) hasil.push(['Hotel 30%', menungguHotel(r) ? 'Under Review' : ditolakHotel(r) ? 'Rejected' : 'Approved', menungguHotel(r) ? 'warning' : ditolakHotel(r) ? 'danger' : 'success']);
  if (Number(r.jumlah_ekstend) > 0) hasil.push([`Extend${Number(r.jumlah_ekstend) > 1 ? ` ${r.jumlah_ekstend}x` : ''}`, menungguExtend(r) ? 'Under Review' : ditolakExtend(r) ? 'Rejected' : 'Approved', menungguExtend(r) ? 'warning' : ditolakExtend(r) ? 'danger' : 'success']);

  return hasil;
};
const grupSppd = (r) => {
  if (r.void) return 'void';
  if (r.current_status === 'rejected') return 'ditolak';
  if (r.current_status === 'under_review') return 'menunggu';
  if (r.current_status === 'signed') {
    if (menungguExtend(r) || menungguHotel(r)) return 'approved';
    if (!r.realisasi_status) return 'approved';
    if (r.realisasi_status === 'under_review') return 'realisasi';
    if (r.realisasi_status === 'rejected') return 'realisasi_ditolak';
  }

  return 'selesai'; // realisasi sudah diverifikasi
};

const ListPengajuan = ({
  grup, // kelompok yang tampil di tab Pengajuan (kosong = tanpa pengelompokan)
  setGrup,
  submitted,
  updateForm,
  toggleDetail,
  toggleApproval,
  toggleLog,
  value,
  toggleR,
  toggleDoc,
  toggleRe,
  done,
  modeKeuangan, // tabel "Sudah diproses KeuanganSppd": tanpa tombol Process, ada kolom tanggal proses
  modeSelesai, // tabel "Sudah diproses UmumSppd": tombol Ubah Tiket, kolom sumber/jumlah tiket, dan status kunci
  ubah,
  extend,
  toggle3, // Tambahkan prop extend
  refresh,
}) => {
  const api = useAxios();
  const { auth } = useAuth();
  // tab kelompok yang aktif digulirkan ke tengah (berguna di HP, saat deretan tab bisa digeser)
  const tabGrupRef = useRef(null);
  const [subApproved, setSubApproved] = useState('semua');
  useEffect(() => {
    const aktif = tabGrupRef.current ? tabGrupRef.current.querySelector('.gp-item.aktif') : null;
    if (aktif) aktif.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [grup]);
  useEffect(() => {
    setSubApproved('semua');
  }, [grup]);
  // AdminSPPD: banyak tombol per baris, jadi dirapikan menjadi satu tombol utama + menu Aksi
  const adalahAdmin = value !== '2' && !!auth?.user?.roles?.includes('AdminSPPD');
  // tampilan baru tabel berlaku di semua tab
  const tampilanBaru = true;
  // modal pilih extend yang dibatalkan
  const [batalRow, setBatalRow] = useState(null);
  // void SPPD: tandai SPPD yang tidak jadi berangkat (sudah atau belum di-approve) beserta alasannya
  const [voidRow, setVoidRow] = useState(null);
  // jumlah SPPD perlu void yang peringatannya sudah ditutup; muncul lagi bila jumlahnya bertambah
  const [peringatanDitutup, setPeringatanDitutup] = useState(0);
  const [alasanVoid, setAlasanVoid] = useState('');
  const [prosesVoid, setProsesVoid] = useState(false);
  const bukaVoid = (row) => {
    setAlasanVoid('');
    setVoidRow(row);
  };
  const kirimVoid = () => {
    setProsesVoid(true);
    api
      .post(`dapi/sppd/pengajuan/${voidRow.id}/void`, { alasan: alasanVoid })
      .then((res) => {
        alert('success', res.data?.message || 'SPPD ditandai void.');
        setVoidRow(null);
        if (refresh) refresh();
      })
      .catch((err) => alert('error', err?.response?.data?.message || err.message))
      .finally(() => setProsesVoid(false));
  };
  // realisasi sudah diverifikasi: tombol Realisasi tidak ditampilkan lagi
  const bisaRealisasi = (row) => value === '1' && !row.void && row.realisasi_status !== 'verified';
  // realisasi yang sudah disubmit: tombol berubah menjadi Edit Realisasi
  const labelRealisasi = (row) => (row.realisasi_status ? 'Edit Realisasi' : 'Realisasi');
  // tidak bisa di-void lagi setelah verifikasi realisasi selesai atau bila sudah void
  const bisaVoid = (row) => value === '1' && !row.void && row.realisasi_status !== 'verified';
  // SPPD yang sudah approved tetap bisa diubah (Update) selama realisasinya belum diupload; setelah itu hanya Ekstend
  const bisaUbahSetelahApprove = (row) => row.current_status === 'signed' && !row.realisasi_status && !row.void;
  // tombol Update tampil untuk SPPD yang belum approved, atau yang sudah approved tetapi belum direalisasi
  const adaUpdate = (row) => row.current_status !== 'signed' || bisaUbahSetelahApprove(row);

  const [search, setSearch] = React.useState('');
  const [listP, setListP] = React.useState([]);
  const [hCol, setHCol] = React.useState(false);
  const [hPro, setHPro] = React.useState(false);
  // filter tahun (kanan atas): tahun berjalan, tahun lain, atau semua
  const [tahun, setTahun] = React.useState(tahunBerjalan());
  const opsiTahun = daftarTahun();

  // pengingat void: SPPD yang sudah lewat tanggal kembali (lebih dari 2 hari) tetapi belum ada realisasi, kemungkinan tidak jadi berangkat
  const [hanyaPerluVoid, setHanyaPerluVoid] = React.useState(false);
  const perluVoid = (row) => {
    const kembali = tanggalValid(row.selesai_tugas);

    return (
      !row.void &&
      !row.realisasi_status &&
      ['signed', 'under_review'].includes(row.current_status) &&
      !!kembali &&
      kembali.isBefore(new Date(Date.now() - 2 * 24 * 3600 * 1000))
    );
  };
  const daftarPerluVoid = value === '1' ? (submitted || []).filter(perluVoid) : [];
  const saring = (daftar) => {
    const hasil = saringTahun(daftar, tahun, ['created_at']);
    // "Tampilkan yang perlu di-void" menampilkan lintas kelompok; selain itu daftar dibatasi pada kelompok yang dipilih
    if (hanyaPerluVoid && daftarPerluVoid.length > 0) return (hasil || []).filter(perluVoid);

    if (!grup || grup === 'semua') return hasil;
    // extend / Hotel 30% yang ditolak: SPPD-nya tetap approved, dicari lintas kelompok (realisasi bisa sudah berjalan)
    if (grup === 'approved' && ['extend_ditolak', 'hotel_ditolak'].includes(subApproved)) {
      const tolak = subApproved === 'extend_ditolak' ? ditolakExtend : ditolakHotel;

      return (hasil || []).filter((r) => r.current_status === 'signed' && !r.void && tolak(r));
    }
    const dalamGrup = (hasil || []).filter((r) => grupSppd(r) === grup);
    if (grup === 'approved' && subApproved === 'extend') return dalamGrup.filter(menungguExtend);
    if (grup === 'approved' && subApproved === 'hotel') return dalamGrup.filter(menungguHotel);

    return dalamGrup;
  };
  // jumlah per kelompok (mengikuti filter tahun)
  const jumlahGrup = {};
  const jumlahSub = {};
  if (grup) {
    (saringTahun(submitted, tahun, ['created_at']) || []).forEach((r) => {
      jumlahGrup[grupSppd(r)] = (jumlahGrup[grupSppd(r)] || 0) + 1;
      jumlahGrup.semua = (jumlahGrup.semua || 0) + 1;
      if (r.current_status === 'signed' && !r.void) {
        if (ditolakExtend(r)) jumlahSub.extend_ditolak = (jumlahSub.extend_ditolak || 0) + 1;
        if (ditolakHotel(r)) jumlahSub.hotel_ditolak = (jumlahSub.hotel_ditolak || 0) + 1;
      }
      if (grupSppd(r) === 'approved') {
        jumlahSub.semua = (jumlahSub.semua || 0) + 1;
        if (menungguExtend(r)) jumlahSub.extend = (jumlahSub.extend || 0) + 1;
        if (menungguHotel(r)) jumlahSub.hotel = (jumlahSub.hotel || 0) + 1;
      }
    });
  }

  useEffect(() => {
    setListP(saring(submitted));
    if (value === '3') {
      setHCol(true);
    }
    if (value === '4') {
      setHPro(true);
    }
  }, [submitted, value, tahun, hanyaPerluVoid, grup, subApproved]);

  useEffect(() => {
    const result = saring(submitted)?.filter((p) =>
      p.nama.toLocaleLowerCase().match(search.toLocaleLowerCase()),
    );
    setListP(result);
    console.log(search);
  }, [search, tahun, hanyaPerluVoid, grup, subApproved]);



  const update = (row) => {
    if (row.current_status !== 'signed') {
      updateForm(row);

      return;
    }
    // SPPD yang sudah approved hanya boleh diubah sebelum ada extend, Hotel 30%, proses tiket Umum, proses uang muka Keuangan, atau realisasi:
    // dicek di server lebih dulu supaya pengguna tidak mengisi form lalu ditolak
    api
      .get(`dapi/sppd/pengajuan/${row.id}/bisa-diubah`)
      .then((res) => {
        const d = res.data.data;
        if (!d.bisa) {
          alert('error', d.alasan);

          return;
        }
        // isi berubah, jadi persetujuan dibatalkan dan diulang dari awal (trigger database pada update SPPD)
        confirmAlert({
          title: 'Ubah SPPD yang sudah disetujui?',
          message: 'Seluruh persetujuan yang sudah ada akan dibatalkan dan SPPD harus disetujui ulang dari awal. Lanjutkan?',
          buttons: [
            { label: 'Ya, ubah', onClick: () => updateForm(row) },
            { label: 'Batal' },
          ],
        });
      })
      .catch((err) => alert('error', err?.response?.data?.message || 'Gagal memeriksa SPPD'));
  };
  // perpanjangan hari / tujuan baru untuk SPPD yang sudah approved
  const perpanjang = (row) => extend(row);
  // label tombol aksi per baris (harus sama dengan yang dirender di kolom Actions) untuk mengukur lebar kolom
  const labelsAksi = (row) => {
    const l = [];
    if (value === '1' && !row.void) {
      if (adaUpdate(row)) l.push('Update');
      if (row.current_status === 'signed') l.push('Ekstend');
    }
    if (row.current_status === 'signed' && value === '1' && !row.void) l.push('Hotel 30%');
    l.push('Detail', 'Approval', 'Logs');
    if (value === '3') l.push('Review');
    l.push('Docs');
    if (value === '4' && !modeKeuangan) l.push(modeSelesai ? 'Ubah Tiket' : 'Process');
    if (bisaVoid(row)) l.push('Void');
    if (bisaRealisasi(row)) l.push('Realisasi');

    return l;
  };
  // daftar aksi per baris untuk tampilan AdminSPPD; syaratnya sama dengan tombol biasa di bawah
  const aksiBaris = (row) => {
    const a = [];
    const approval = { label: 'Approval', ikon: 'verified', warna: 'success', jalan: () => toggleApproval(row) };
    // tab Pengajuan: semua aksi ada di menu Action (tanpa tombol utama)
    if (value === '3') a.push({ label: 'Review', warna: 'primary', jalan: () => toggleR(row) });
    if (value === '4' && !modeSelesai && !modeKeuangan) a.push({ label: 'Process', ikon: 'play_circle', warna: 'info', jalan: () => done(row) });
    if (value === '4' && modeSelesai) a.push({ label: 'Ubah Tiket', ikon: 'confirmation_number', warna: 'info', jalan: () => ubah(row) });
    if (value === '1' && !row.void && adaUpdate(row)) a.push({ label: 'Update', ikon: 'edit', warna: 'danger', jalan: () => update(row) });
    if (value === '1' && !row.void && row.current_status === 'signed') a.push({ label: 'Ekstend', ikon: 'edit', warna: 'danger', jalan: () => perpanjang(row) });
    if (row.current_status === 'signed' && value === '1' && !row.void) a.push({ label: 'Hotel 30%', ikon: 'hotel', warna: 'dark', jalan: () => toggle3(row) });
    if (Number(row.jumlah_ekstend) > 0 && !row.void) a.push({ label: 'Batalkan Extend', ikon: 'event_busy', warna: 'danger', jalan: () => setBatalRow(row) });
    a.push({ label: 'Detail', ikon: 'info', warna: 'dark', jalan: () => toggleDetail(row) });
    a.push(approval);
    a.push({ label: 'Logs', ikon: 'history', warna: 'primary', jalan: () => toggleLog(row) });
    a.push({ label: 'Docs', ikon: 'description', warna: 'warning', jalan: () => toggleDoc(row) });
    // setelah realisasi diunggah: cetak semua dokumen SPPD berurutan dalam satu PDF (serah terima, ST, laporan, extend, hotel 30%, pernyataan rill)
    if (row.realisasi_status && !row.void) a.push({ label: 'Cetak Doc', ikon: 'print', warna: 'dark', jalan: () => toggleDoc(row, 'lengkap') });
    if (bisaRealisasi(row)) {
      a.push({
        label: labelRealisasi(row),
        ikon: row.realisasi_status ? 'edit_note' : 'assignment_turned_in',
        warna: 'warning',
        jalan: () => (row.current_status === 'signed' ? toggleRe(row) : alert('error', 'Realisasi hanya bisa dilakukan pada status approved')),
      });
    }
    if (bisaVoid(row)) a.push({ label: 'Void', ikon: 'block', warna: 'secondary', jalan: () => bukaVoid(row), pisah: true });

    return a;
  };

  // tab SPPD SAYA (value 2): tombol utama Logs, aksi lainnya masuk menu More
  const aksiSppdSaya = (row) => {
    const semua = aksiBaris(row);
    const logs = semua.find((x) => x.label === 'Logs');

    return logs ? [logs, ...semua.filter((x) => x !== logs)] : semua;
  };

  const columns = [
    {
      name: 'Actions',
      width: value === '3' ? '220px' : value === '2' ? '190px' : adalahAdmin ? (value === '1' ? '130px' : '220px') : lebarKolomTombol(submitted, labelsAksi),
      // tab Review: tombol Review (jenis persetujuan sebagai tulisan kecil di bawahnya) dan More untuk aksi lainnya
      selector: (row) => (value === '3' ? <AksiBaris aksi={aksiBaris(row)} ketUtama={labelLangkahSingkat(row.current_type)} labelLain="More" /> : value === '2' ? <AksiBaris aksi={aksiSppdSaya(row)} labelLain="More" seragam /> : adalahAdmin ? <AksiBaris aksi={aksiBaris(row)} semuaDiMenu={value === '1'} ketUtama={value === '4' && !modeSelesai && !modeKeuangan ? jenisProses(row) || undefined : undefined} /> : (
        <>
          {value === '1' && !row.void && adaUpdate(row) ? (
            <Button className="me-2" size="sm" outline color="danger" tag="input" type="reset" value="Update" onClick={() => update(row)} />
          ) : (
            ''
          )}
          {value === '1' && !row.void && row.current_status === 'signed' ? (
            <Button className="me-2" size="sm" outline color="danger" tag="input" type="reset" value="Ekstend" onClick={() => perpanjang(row)} />
          ) : (
            ''
          )}

          {row.current_status === 'signed' && value === '1' && !row.void ? (
            <Button
              size="sm"
              className="me-2"
              outline
              color="dark"
              tag="input"
              type="reset"
              value="Hotel 30%"
              onClick={() => toggle3(row)}
            />
          ) : ('')}

          <Button
            className="me-2"
            size="sm"
            outline
            color="dark"
            tag="input"
            type="reset"
            value="Detail"
            onClick={() => toggleDetail(row)}
          />
          <Button
            className="me-2"
            size="sm"
            outline
            color="success"
            tag="input"
            type="reset"
            value="Approval"
            onClick={() => toggleApproval(row)}
          />
          <Button
            className="me-2"
            size="sm"
            outline
            color="primary"
            tag="input"
            type="reset"
            value="Logs"
            onClick={() => toggleLog(row)}
          />
          {value === '3' ? (
            <Button
              className="me-2"
              size="sm"
              outline
              color="danger"
              tag="input"
              type="reset"
              value="Review"
              onClick={() => toggleR(row)}
            />
          ) : (
            ''
          )}
          <Button
            className="me-2"
            size="sm"
            outline
            color="warning"
            tag="input"
            type="reset"
            value="Docs"
            onClick={() => toggleDoc(row)}
          />

          {value === '4' && !modeSelesai && !modeKeuangan ? (
            <Button className="me-2" size="sm" outline color="info" style={{ lineHeight: 1.2 }} onClick={() => done(row)}>
              Process
              {jenisProses(row) ? <small style={{ display: 'block', fontSize: 10, fontWeight: 500, opacity: 0.85, lineHeight: 1.1 }}>{jenisProses(row)}</small> : null}
            </Button>
          ) : (
            ''
          )}

          {value === '4' && modeSelesai ? (
            <Button
              className="me-2"
              size="sm"
              outline
              color="info"
              tag="input"
              type="reset"
              value="Ubah Tiket"
              title="Ubah / tambah tiket (juga setelah diproses divisi keuangan)"
              onClick={() => ubah(row)}
            />
          ) : (
            ''
          )}

          {bisaVoid(row) ? (
            <Button
              className="me-2"
              size="sm"
              outline
              color="secondary"
              tag="input"
              type="reset"
              value="Void"
              onClick={() => bukaVoid(row)}
            />
          ) : (
            ''
          )}

          {bisaRealisasi(row) ? (
            <Button
              className="me-2"
              size="sm"
              outline
              color="warning"
              tag="input"
              type="reset"
              value={labelRealisasi(row)}
              onClick={() => {
                if (row.current_status === 'signed') {
                  toggleRe(row);
                } else {
                  alert('error', 'Realisasi hanya bisa dilakukan pada status approved');
                }
              }}
            />
          ) : (
            ''
          )}
        </>
      )),
    },
    {
      name: 'Nomor ST',
      // badge tidak bisa diukur otomatis: nomor + ruang badge 'Extend n x'
      ukur: (row) => `${row.nomor_sppd || ''}${value !== '4' && row.jumlah_ekstend > 0 ? '          Extend 2x' : ''}`,
      selector: (row) => (
        <>
          {row.nomor_sppd}
          {value !== '4' && row.jumlah_ekstend > 0 ? (
            <Badge color="primary" className="ms-1" title={`Sudah mengajukan extend (${row.jumlah_ekstend}x)`}>
              Extend{row.jumlah_ekstend > 1 ? ` ${row.jumlah_ekstend}x` : ''}
            </Badge>
          ) : null}
        </>
      ),
    },
    {
      name: 'Nama',
      selector: (row) => row.nama,
    },
    ...(value === '1'
      ? [
          {
            name: 'Diajukan oleh',
            selector: (row) => row.first_name,
          },
        ]
      : []),
    {
      name: 'Jabatan',
      selector: (row) => row.jabatan,
    },
    {
      name: 'Tujuan SPPD',
      ukur: (row) => (row.tujuan_daftar || []).map((t) => `${t.nama}${String.fromCharCode(10)}Berangkat 00 Mmm 0000 00:00 - Tiba 00 Mmm 0000 00:00`).join(String.fromCharCode(10)),
      selector: (row) =>
        (row.tujuan_daftar || []).length ? (
          <div className="sel-tumpuk">
            {row.tujuan_daftar.map((t) => (
              <div className="sel-tujuan" key={`${t.nama}-${t.berangkat}`}>
                <span className="sel-utama">{t.nama}</span>
                <span className="sel-kecil">
                  {formatTanggal(t.berangkat, 'DD MMM YYYY HH:mm')} - {formatTanggal(t.tiba, 'DD MMM YYYY HH:mm')}
                </span>
              </div>
            ))}
          </div>
        ) : (
          '-'
        ),
    },

    {
      name: 'Diajukan sejak',
      ...(tampilanBaru ? { width: '170px' } : {}),
      selector: (row) =>
        formatTanggal(row.created_at, 'M/D/YYYY h:mm:ss A'),
    },
    {
      name: modeKeuangan ? 'Jenis Proses' : 'Keterangan',
      selector: (row) =>
      (
        <>
          {modeKeuangan ? (
            <Badge color={(LABEL_PROSES[row.type_proses] || {}).warna || 'info'} style={{ width: '100px' }}>
              {(LABEL_PROSES[row.type_proses] || {}).label || row.type_proses}
            </Badge>
          ) : null}
          {row.uangmuka_aktual ? (
            <Badge color="warning" className="ms-1" title={row.catatan_aktual || 'Termin uang muka tidak dibayar di muka'}>
              {Array.isArray(row.termin_aktual) && row.termin_aktual.length ? `Termin ${row.termin_aktual.join(', ')} dibayar di aktual` : 'Dibayar di aktual'}
            </Badge>
          ) : null}
          {row.mode_ekstend ? (
            <Badge color="primary" className="ms-1" title={row.ekstend_judul}>
              Extend
            </Badge>
          ) : null}
          {row.termin_terbukti > 0 ? (
            <Badge color="warning" className="ms-1" title="Sebagian termin sudah dibuktikan transfer, masih dalam proses">
              Dalam proses {row.termin_terbukti}/{row.termin_total} termin
            </Badge>
          ) : null}
        </>
      ),
      omit: !hPro || !!modeSelesai,
    },
    {
      name: 'Tanggal Diproses',
      selector: (row) => (row.tgl_proses ? new Date(String(row.tgl_proses).replace(' ', 'T')).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-'),
      omit: !modeKeuangan,
    },
    {
      name: 'Sumber Tiket',
      selector: (row) => LABEL_SUMBER_TIKET[row.sumber_tiket] || '-',
      omit: !modeSelesai,
    },
    {
      name: 'Tiket',
      selector: (row) =>
        row.jumlah_tiket > 0 ? `${row.jumlah_tiket} tiket · Rp ${Number(row.total_tiket).toLocaleString('id-ID')}` : '-',
      omit: !modeSelesai,
    },
    {
      name: 'Status Proses',
      selector: (row) =>
        row.sudah_keuangan ? (
          <Badge color="info" style={{ width: '220px' }} title="Divisi keuangan sudah memproses; tiket (mis. tiket pulang) masih bisa ditambah atau diubah">
            Sudah diproses divisi keuangan
          </Badge>
        ) : (
          <Badge color="success" style={{ width: '220px' }}>
            Menunggu divisi keuangan
          </Badge>
        ),
      omit: !modeSelesai,
    },
    {
      name: 'Jenis Persetujuan',
      selector: (row) => (
        <Badge color="success" style={{ width: '100px' }}>
          {row.current_type}
        </Badge>
      ),
      omit: !hCol,
    },
    {
      name: 'Status Pengajuan',
      ...(tampilanBaru ? { width: '140px' } : {}),
      selector: (row) =>
        row.void ? (
          <Badge color="dark" style={{ width: '100px' }} title={row.alasan_void || ''}>
            Void
          </Badge>
        ) : row.current_status === 'signed' ? (
          <Badge color="success" style={{ width: '100px' }}>
            Approved
          </Badge>
        ) : row.current_status === 'rejected' ? (
          <Badge color="danger" style={{ width: '100px' }}>
            Rejected
          </Badge>
        ) : (
          <Badge color="warning" style={{ width: '100px' }}>
            Under Review
          </Badge>
        ),
      omit: hCol,
    },
    {
      name: 'Alasan Void',
      selector: (row) => row.alasan_void || '',
      omit: !(listP || []).some((r) => r.void),
    },

    {
      name: 'Status Realisasi',
      ...(tampilanBaru ? { width: '140px' } : {}),
      selector: (row) =>
        row.realisasi_status ? (
          <Badge color="info" style={{ width: '100px' }}>
            {row.realisasi_status}
          </Badge>
        ) : (
          <Badge color="dark" style={{ width: '100px' }}>
            Belum Ada
          </Badge>
        ),
    },
  ];

  // tab Pengajuan: data yang berhubungan ditumpuk dalam satu sel supaya kolom lebih sedikit dan rapi (kolom asli tetap dipakai untuk Excel)
  const kolomRapi = (cols) => {
    const hasil = [];
    cols.forEach((k) => {
      if (k.name === 'Nomor ST') {
        hasil.push({
          ...k,
          ukur: (row) => `${row.nomor_sppd || ''}
${barisStatus(row).map(([n, v]) => `${n}: ${v}`).join(String.fromCharCode(10))}`,
          selector: (row) => (
            <div className="sel-tumpuk">
              <span className="sel-utama">{row.nomor_sppd}</span>
              <span className="sel-status">
                {barisStatus(row).map(([nama, nilai, nada]) => (
                  <span className="sel-st-baris" key={nama} title={nama === 'SPPD' && row.alasan_void ? row.alasan_void : undefined}>
                    <span className="sel-st-nama">{nama}</span>
                    <span className={`sel-st-nilai ${NADA[nada]}`}>{nilai}</span>
                  </span>
                ))}
              </span>
            </div>
          ),
        });
      } else if (k.name === 'Status Pengajuan' || k.name === 'Status Realisasi') {
        // sudah digabung ke bawah nomor ST (tab Pengajuan)
      } else if (k.name === 'Nama') {
        hasil.push({
          name: 'Pelaksana',
          ukur: (row) => `${row.nama || ''}
${row.jabatan || ''}`,
          selector: (row) => (
            <div className="sel-tumpuk">
              <span className="sel-utama">{row.nama}</span>
              <span className="sel-kecil">{row.jabatan}</span>
            </div>
          ),
        });
      } else if (k.name === 'Jabatan') {
        // sudah digabung ke kolom Pelaksana
      } else if (k.name === 'Diajukan oleh') {
        hasil.push({
          name: 'Diajukan oleh',
          ukur: (row) => `${row.first_name || ''}
${formatTanggal(row.created_at, 'DD MMM YYYY HH:mm')}`,
          selector: (row) => (
            <div className="sel-tumpuk">
              <span className="sel-utama">{row.first_name}</span>
              <span className="sel-kecil">{formatTanggal(row.created_at, 'DD MMM YYYY HH:mm')}</span>
            </div>
          ),
        });
      } else if (k.name === 'Diajukan sejak' && cols.some((c) => c.name === 'Diajukan oleh')) {
        // sudah digabung ke kolom Diajukan (tab Pengajuan); tab lain tetap memakai kolom ini
      } else {
        hasil.push(k);
      }
    });

    return hasil;
  };

  const tampilkanPerluVoid = () => {
    setTahun('semua');
    setHanyaPerluVoid(true);
  };

  return (
    <>
      {daftarPerluVoid.length > 0 && (daftarPerluVoid.length > peringatanDitutup || hanyaPerluVoid) ? (
        <Alert
          color="warning"
          toggle={() => {
            setPeringatanDitutup(daftarPerluVoid.length);
            setHanyaPerluVoid(false);
          }}
          className="d-flex justify-content-between align-items-center flex-wrap gap-2"
        >
          <div>
            <b>{daftarPerluVoid.length} SPPD</b> sudah lewat tanggal kembali tetapi belum ada realisasi. Jika perjalanan dinas tidak jadi berangkat,
            segera lakukan <b>Void</b> beserta alasannya.
          </div>
          <Button
            size="sm"
            color="warning"
            outline
            className="text-nowrap"
            onClick={() => (hanyaPerluVoid ? setHanyaPerluVoid(false) : tampilkanPerluVoid())}
          >
            {hanyaPerluVoid ? 'Tampilkan semua SPPD' : 'Tampilkan yang perlu di-void'}
          </Button>
        </Alert>
      ) : null}
      {grup ? (
        <div className="gp-tab" role="tablist" aria-label="Kelompok SPPD" ref={tabGrupRef}>
          {GRUP.map(([k, label, singkat]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={grup === k && !hanyaPerluVoid}
              title={label}
              className={`gp-item ${k}${grup === k && !hanyaPerluVoid ? ' aktif' : ''}`}
              onClick={() => {
                setHanyaPerluVoid(false);
                setGrup(k);
              }}
            >
              <span className="gp-label gp-penuh">{label}</span>
              <span className="gp-label gp-singkat">{singkat}</span>
              <span className="gp-angka">{jumlahGrup[k] || 0}</span>
            </button>
          ))}
        </div>
      ) : null}
      {grup === 'approved' && !hanyaPerluVoid ? (
        <div className="gp-sub" role="tablist" aria-label="Rincian Approved">
          {SUB_APPROVED.map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={subApproved === k} className={subApproved === k ? 'aktif' : ''} onClick={() => setSubApproved(k)}>
              {label}
              <span className="gp-angka">{jumlahSub[k] || 0}</span>
            </button>
          ))}
        </div>
      ) : null}
      <DataTable
        keyField={value === '4' ? 'id_unique' : 'id'}
        columns={tampilanBaru ? pasKolomRapat(kolomRapi(columns), listP, KOLOM_LUWES) : pasKolom(columns, listP)}
        data={listP}
        {...setelanTabel}
        pointerOnHover={false}
        subHeaderComponent={
          <div className="baris-filter">
            <Input
              type="text"
              value={search}
              placeholder="search . . . . "
              className="kolom-cari"
              onChange={(e) => setSearch(e.target.value)}
            />
            <PilihTahun tahun={tahun} onChange={setTahun} daftar={opsiTahun} />
            <TombolExcel kolom={columns} data={listP} namaFile={`SPPD ${tahun === 'semua' ? 'Semua Tahun' : tahun}`} />
          </div>
        }
      />

      <ModalBatalEkstend row={batalRow} onTutup={() => setBatalRow(null)} onUbah={refresh} />
      <Modal isOpen={!!voidRow} toggle={() => setVoidRow(null)}>
        <ModalHeader toggle={() => setVoidRow(null)}>Void SPPD</ModalHeader>
        <ModalBody>
          <p className="mb-2">
            SPPD <b>{voidRow?.nomor_sppd}</b> a.n. {voidRow?.nama} akan ditandai void. SPPD void tidak bisa diproses lagi dan tidak bisa dibatalkan.
            Tombol void tidak tersedia setelah verifikasi realisasi selesai.
          </p>
          <Input
            type="textarea"
            rows={3}
            placeholder="Alasan void (wajib), misalnya: perjalanan dinas tidak jadi berangkat"
            value={alasanVoid}
            onChange={(e) => setAlasanVoid(e.target.value)}
          />
        </ModalBody>
        <ModalFooter>
          <Button color="secondary" outline onClick={() => setVoidRow(null)} disabled={prosesVoid}>
            Batal
          </Button>
          <Button color="danger" onClick={kirimVoid} disabled={prosesVoid || alasanVoid.trim().length < 5}>
            {prosesVoid ? 'Memproses...' : 'Void SPPD'}
          </Button>
        </ModalFooter>
      </Modal>
    </>
  );
};
ListPengajuan.propTypes = {
  submitted: PropTypes.array,
  updateForm: PropTypes.func,
  toggleApproval: PropTypes.func,
  toggleLog: PropTypes.func,
  value: PropTypes.string,
  grup: PropTypes.string,
  setGrup: PropTypes.func,
  toggleDetail: PropTypes.func,
  toggleR: PropTypes.func,
  toggleDoc: PropTypes.func,
  toggleRe: PropTypes.func,
  done: PropTypes.func,
  modeSelesai: PropTypes.bool,
  modeKeuangan: PropTypes.bool,
  ubah: PropTypes.func,
  extend: PropTypes.func, 
  toggle3:PropTypes.func,// Tambahkan propTypes extend
  refresh: PropTypes.func,
};

export default ListPengajuan;
