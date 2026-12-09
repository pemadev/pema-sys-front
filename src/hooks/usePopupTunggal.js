import { useEffect, useRef } from 'react';

// Popup melayang (Alischa, pesan, notifikasi) hanya boleh terbuka satu: begitu salah satu dibuka, yang lain ditutup.
// Dipakai: usePopupTunggal('nama', terbuka, () => tutup());
const PERISTIWA = 'pema-popup-dibuka';

const usePopupTunggal = (nama, terbuka, tutup) => {
  const tutupRef = useRef(tutup);
  tutupRef.current = tutup;

  // saat popup ini dibuka: umumkan supaya yang lain menutup diri
  useEffect(() => {
    if (terbuka) window.dispatchEvent(new CustomEvent(PERISTIWA, { detail: nama }));
  }, [terbuka, nama]);

  // saat popup lain dibuka: tutup popup ini
  useEffect(() => {
    const dengar = (e) => {
      if (e.detail !== nama) tutupRef.current();
    };
    window.addEventListener(PERISTIWA, dengar);

    return () => window.removeEventListener(PERISTIWA, dengar);
  }, [nama]);
};

export default usePopupTunggal;
