import { useContext, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import useAxios from './useAxios';
import SidebarData from '../layouts/sidebars/sidebardata/SidebarData';
import HorizontalSidebarData from '../layouts/sidebars/sidebardata/HorizontalSidebarData';
import DirectorSidebarData from '../layouts/sidebars/sidebardata/DirectorSidebarData';
import { aturPengirim, catatAktivitas, kirimSebelumTutup, pasangIdPerangkat, pasangPelacakUnduh } from '../utils/aktivitas';

// nama menu menurut alamat halaman, dari data sidebar
const PETA_MENU = (() => {
  const peta = new Map();
  const telusuri = (daftar) =>
    (daftar || []).forEach((m) => {
      if (m.href && m.title && !peta.has(m.href)) peta.set(m.href, m.title);
      if (m.children) telusuri(m.children);
    });
  [SidebarData, HorizontalSidebarData, DirectorSidebarData].forEach(telusuri);

  return peta;
})();

const labelHalaman = (path) => {
  if (PETA_MENU.has(path)) return PETA_MENU.get(path);
  let terbaik = '';
  PETA_MENU.forEach((judul, href) => {
    if (href !== '/' && path.startsWith(`${href}/`) && href.length > terbaik.length) terbaik = href;
  });

  return terbaik ? `${PETA_MENU.get(terbaik)} (${path})` : path;
};

// hanya Setting > Lokasi User dan Alischa (riwayat) yang tidak dicatat saat dibuka SuperAdmin
const HALAMAN_SETTING = ['/setting/lokasi', '/setting/agen-ai'];

// Mencatat buka menu (perpindahan halaman) dan unduhan untuk Setting > Log Aktivitas. Dipasang sekali di App.
const usePelacakAktivitas = () => {
  const { auth } = useContext(AuthContext);
  const api = useAxios();
  const apiRef = useRef(api);
  apiRef.current = api;
  const tokenRef = useRef(auth?.token);
  tokenRef.current = auth?.token;
  const sudahLogin = !!auth?.token;
  const rolesRef = useRef([]);
  rolesRef.current = auth?.user?.roles || [];
  const { pathname } = useLocation();

  useEffect(() => {
    pasangIdPerangkat();
    pasangPelacakUnduh();
    aturPengirim((events) => apiRef.current.post('dapi/aktivitas/catat', { events }));
    const saatDisembunyikan = () => {
      if (document.visibilityState === 'hidden') kirimSebelumTutup(tokenRef.current);
    };
    document.addEventListener('visibilitychange', saatDisembunyikan);

    return () => document.removeEventListener('visibilitychange', saatDisembunyikan);
  }, []);

  useEffect(() => {
    // halaman sebelum login (login, lupa password, tautan publik) tidak dicatat
    if (!sudahLogin || pathname.startsWith('/auth')) return;
    // SuperAdmin membuka Lokasi User atau Alischa: tidak dicatat; halaman Setting dan aktivitas SuperAdmin lainnya tetap dicatat
    if (rolesRef.current.includes('SuperAdmin') && HALAMAN_SETTING.some((h) => pathname === h || pathname.startsWith(`${h}/`))) return;
    catatAktivitas('menu', `Buka menu: ${labelHalaman(pathname)}`, pathname);
  }, [pathname, sudahLogin]);
};

export default usePelacakAktivitas;
