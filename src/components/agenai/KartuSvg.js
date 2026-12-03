import React, { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import MaterialIcon from '@material/react-material-icon';

// Gambar vektor (SVG) buatan Alischa: ditampilkan sebagai gambar dan bisa diunduh sebagai SVG atau PNG.
// Claude tidak membuat gambar piksel; ia menulis kode SVG. Kode dibersihkan dulu (tanpa skrip, tanpa sumber luar) dan hanya
// ditampilkan lewat <img> (SVG di dalam <img> tidak bisa menjalankan skrip), sehingga aman walau isinya berasal dari model.

const LARANG_TAG = ['script', 'foreignobject', 'iframe', 'object', 'embed', 'audio', 'video', 'canvas', 'link', 'meta', 'animate', 'set', 'animatetransform', 'animatemotion'];

// kembalikan { svg, lebar, tinggi } yang sudah bersih, atau null bila bukan SVG yang valid / belum lengkap (mis. masih dialirkan)
export const bersihkanSvg = (kode) => {
  try {
    const dok = new DOMParser().parseFromString(String(kode).trim(), 'image/svg+xml');
    const akar = dok.documentElement;
    if (!akar || akar.nodeName.toLowerCase() !== 'svg' || dok.getElementsByTagName('parsererror').length) return null;

    const semua = [akar, ...Array.from(akar.querySelectorAll('*'))];
    semua.forEach((el) => {
      if (LARANG_TAG.includes(el.nodeName.toLowerCase())) {
        el.remove();

        return;
      }
      Array.from(el.attributes).forEach((a) => {
        const nama = a.name.toLowerCase();
        const nilai = a.value.trim().toLowerCase();
        const tautan = nama === 'href' || nama === 'xlink:href';
        // atribut kejadian (onclick, dst.) dibuang; tautan hanya ke bagian dalam gambar (#id) atau gambar data
        if (nama.startsWith('on') || (tautan && !(nilai.startsWith('#') || nilai.startsWith('data:image/')))) el.removeAttribute(a.name);
        else if (/url\(\s*['"]?\s*(https?:|\/\/|javascript:)/i.test(a.value)) el.removeAttribute(a.name);
      });
    });
    // gaya: buang @import dan url() ke luar
    akar.querySelectorAll('style').forEach((st) => {
      st.textContent = st.textContent.replace(/@import[^;]+;?/gi, '').replace(/url\(\s*['"]?\s*(https?:|\/\/)[^)]*\)/gi, 'none');
    });

    if (!akar.getAttribute('xmlns')) akar.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    // ukuran dasar: dari viewBox, atau width / height
    const vb = (akar.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
    let lebar = vb.length === 4 && vb[2] > 0 ? vb[2] : parseFloat(akar.getAttribute('width')) || 0;
    let tinggi = vb.length === 4 && vb[3] > 0 ? vb[3] : parseFloat(akar.getAttribute('height')) || 0;
    if (!lebar || !tinggi) {
      lebar = 512;
      tinggi = 512;
    }
    if (!akar.getAttribute('viewBox')) akar.setAttribute('viewBox', `0 0 ${lebar} ${tinggi}`);
    akar.removeAttribute('width');
    akar.removeAttribute('height');

    return { svg: new XMLSerializer().serializeToString(akar), lebar, tinggi };
  } catch (e) {
    return null;
  }
};

const unduh = (url, nama) => {
  const a = document.createElement('a');
  a.href = url;
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  a.remove();
};

const KartuSvg = ({ kode }) => {
  const [lihatKode, setLihatKode] = useState(false);
  const [galat, setGalat] = useState('');
  const hasil = useMemo(() => bersihkanSvg(kode), [kode]);

  // belum lengkap (masih dialirkan) atau tidak valid: tampilkan sebagai kode biasa
  if (!hasil) {
    return (
      <pre className="ai-kode" data-bahasa="svg">
        <code>{kode}</code>
      </pre>
    );
  }

  const urlData = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(hasil.svg)}`;

  const unduhSvg = () => {
    const url = URL.createObjectURL(new Blob([hasil.svg], { type: 'image/svg+xml' }));
    unduh(url, 'gambar-haba.svg');
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const unduhPng = () => {
    setGalat('');
    const skala = Math.max(1, Math.min(4, 2048 / Math.max(hasil.lebar, hasil.tinggi)));
    const gambar = new Image();
    gambar.onload = () => {
      try {
        const kanvas = document.createElement('canvas');
        kanvas.width = Math.round(hasil.lebar * skala);
        kanvas.height = Math.round(hasil.tinggi * skala);
        kanvas.getContext('2d').drawImage(gambar, 0, 0, kanvas.width, kanvas.height);
        kanvas.toBlob((blob) => {
          if (!blob) {
            setGalat('PNG gagal dibuat. Unduh sebagai SVG.');

            return;
          }
          const url = URL.createObjectURL(blob);
          unduh(url, 'gambar-haba.png');
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, 'image/png');
      } catch (e) {
        setGalat('PNG gagal dibuat. Unduh sebagai SVG.');
      }
    };
    gambar.onerror = () => setGalat('Gambar tidak dapat dirender menjadi PNG. Unduh sebagai SVG.');
    gambar.src = urlData;
  };

  return (
    <div className="ai-svg">
      <div className="ai-svg__gambar">
        <img src={urlData} alt="Gambar vektor buatan Alischa" />
      </div>
      <div className="ai-svg__aksi">
        <button type="button" onClick={unduhPng} title="Unduh sebagai PNG">
          <MaterialIcon icon="image" /> PNG
        </button>
        <button type="button" onClick={unduhSvg} title="Unduh sebagai SVG (vektor)">
          <MaterialIcon icon="download" /> SVG
        </button>
        <button type="button" onClick={() => setLihatKode((v) => !v)} aria-pressed={lihatKode}>
          <MaterialIcon icon="code" /> {lihatKode ? 'Sembunyikan kode' : 'Kode'}
        </button>
      </div>
      {galat ? <div className="ai-svg__galat">{galat}</div> : null}
      {lihatKode ? (
        <pre className="ai-kode" data-bahasa="svg">
          <code>{kode}</code>
        </pre>
      ) : null}
    </div>
  );
};

KartuSvg.propTypes = { kode: PropTypes.string.isRequired };

export default KartuSvg;
