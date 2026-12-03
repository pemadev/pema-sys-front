import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import useAuth from './useAuth';
import useAxios from './useAxios';
import { saringTahun, tahunBerjalan } from '../utils/tahun';

const SELANG_MS = 3 * 60 * 1000; // pembaruan berkala
const TUNDA_MS = 2500; // beri jalan dulu untuk permintaan halaman yang sedang dibuka
const JEDA_MIN_MS = 20 * 1000; // pindah halaman berulang tidak memicu pengambilan baru sebelum jeda ini

// Angka di menu SPPD dan ADM: jumlah angka "perlu perhatian" pada tab masing-masing halaman, dihitung dengan data dan aturan yang sama.
//  SPPD  = tab PERSETUJUAN SPPD (menunggu persetujuan saya, tahun berjalan) + tab PERLU DIPROSES (hanya UmumSppd / KeuanganSppd)
//  ADM   = tab Review (surat menunggu paraf/ttd saya) + Surat Masuk + CC yang belum dibaca
// Dimuat ulang tiap 3 menit (hanya saat tab terlihat) dan setelah pindah halaman (ditunda sebentar dan diberi jeda minimum),
// supaya angka ikut turun setelah suatu item diselesaikan tanpa membebani server: daftar yang diambil termasuk query yang berat.
const useBadgeMenu = () => {
  const { auth } = useAuth();
  const api = useAxios();
  const lokasi = useLocation();
  const [angka, setAngka] = useState({ sppd: 0, adm: 0 });
  const terakhirRef = useRef(0);

  useEffect(() => {
    const roles = auth?.user?.roles || [];
    if (!auth?.user) return undefined;
    let aktif = true;

    const ambil = (url) =>
      api
        .get(url)
        .then((res) => res.data?.data || [])
        .catch(() => []);
    const tahunIni = (daftar) => saringTahun(daftar, tahunBerjalan(), ['created_at']).length;

    const muat = async () => {
      terakhirRef.current = Date.now();
      // berurutan (bukan serentak) agar permintaan lain di server yang sama tidak terhalang rentetan query berat
      const reviewSppd = roles.includes('Employee') ? await ambil('dapi/sppd/pengajuan?ref=review') : [];
      const prosesSppd = roles.includes('UmumSppd') || roles.includes('KeuanganSppd') ? await ambil(`dapi/sppd/pengajuan?ref=${roles.includes('UmumSppd') ? 'by_umum' : 'by_keuangan'}`) : [];
      const reviewAdm = roles.includes('Employee') ? await ambil('dapi/adm/surat/review') : [];
      const masukAdm = roles.includes('Employee') ? await ambil('dapi/adm/suratmasuk/to_me') : [];
      const ccAdm = roles.includes('Employee') ? await ambil('dapi/adm/suratmasuk/cc') : [];
      if (!aktif) return;
      setAngka({
        sppd: tahunIni(reviewSppd) + tahunIni(prosesSppd),
        adm: reviewAdm.length + masukAdm.length + ccAdm.filter((p) => p.read_by === null).length,
      });
    };

    // setelah pindah halaman: tunda dulu, dan lewati bila baru saja diambil
    const sisaJeda = Math.max(0, JEDA_MIN_MS - (Date.now() - terakhirRef.current));
    const tunda = setTimeout(muat, Math.max(TUNDA_MS, sisaJeda));
    const pengatur = setInterval(() => {
      if (!document.hidden) muat();
    }, SELANG_MS);

    return () => {
      aktif = false;
      clearTimeout(tunda);
      clearInterval(pengatur);
    };
  }, [auth?.user?.employe_id, lokasi.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  return angka;
};

export default useBadgeMenu;
