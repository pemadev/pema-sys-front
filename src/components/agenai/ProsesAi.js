import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import MaterialIcon from '@material/react-material-icon';

// Penunjuk proses Agen AI: menampilkan tahap yang sedang berjalan, bukan hanya tiga titik.
// Tahap sebelum jawaban pertama (membaca lampiran, mempelajari, memikirkan) adalah perkiraan berdasarkan waktu tunggu,
// karena server tidak mengirim kabar tahap; tahap menulis, menyusun dokumen, dan membuat gambar dibaca dari teks yang sedang mengalir.

const tahapTunggu = (detik, namaLampiran) => {
  const jumlah = namaLampiran.length;
  if (jumlah > 0) {
    if (detik < 3) return { ikon: 'menu_book', label: jumlah === 1 ? `Membaca lampiran ${namaLampiran[0]}` : `Membaca ${jumlah} lampiran` };
    if (detik < 8) return { ikon: 'travel_explore', label: 'Mempelajari isinya' };

    return { ikon: 'psychology', label: 'Memikirkan jawaban' };
  }
  if (detik < 4) return { ikon: 'psychology', label: 'Memikirkan' };
  if (detik < 9) return { ikon: 'travel_explore', label: 'Mempelajari permintaan' };

  return { ikon: 'edit_note', label: 'Menyusun jawaban' };
};

// tahap saat jawaban sudah mengalir: bergantung pada blok yang sedang ditulis
export const tahapMenulis = (teks) => {
  const pagar = String(teks).match(/```[^\n]*/g) || [];
  if (pagar.length % 2 === 1) {
    const label = pagar[pagar.length - 1].replace('```', '').trim().toLowerCase();
    if (label === 'svg') return { ikon: 'draw', label: 'Membuat gambar' };
    if (label === 'dokumen') return { ikon: 'description', label: 'Menyusun dokumen' };

    return { ikon: 'code', label: 'Menulis kode' };
  }
  if (/<svg[\s>]/i.test(teks) && !/<\/svg\s*>/i.test(teks)) return { ikon: 'draw', label: 'Membuat gambar' };

  return { ikon: 'edit', label: 'Menulis jawaban' };
};

const ProsesAi = ({ mulai, namaLampiran, teks }) => {
  const [detik, setDetik] = useState(Math.max(0, Math.floor((Date.now() - mulai) / 1000)));
  useEffect(() => {
    const t = setInterval(() => setDetik(Math.max(0, Math.floor((Date.now() - mulai) / 1000))), 1000);

    return () => clearInterval(t);
  }, [mulai]);

  const tahap = teks ? tahapMenulis(teks) : tahapTunggu(detik, namaLampiran);

  return (
    <div className={`agen-ai__proses${teks ? ' menulis' : ''}`} role="status" aria-live="polite">
      <MaterialIcon icon={tahap.ikon} />
      <span className="agen-ai__proses-label">{tahap.label}</span>
      <span className="agen-ai__proses-titik" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {detik >= 5 ? <small>{detik} dtk</small> : null}
    </div>
  );
};

ProsesAi.propTypes = {
  mulai: PropTypes.number.isRequired,
  namaLampiran: PropTypes.arrayOf(PropTypes.string),
  teks: PropTypes.string,
};
ProsesAi.defaultProps = { namaLampiran: [], teks: '' };

export default ProsesAi;
