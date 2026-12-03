import React from 'react';
import KartuSvg from './KartuSvg';
import KartuDokumen from './KartuDokumen';

// Markdown ringan untuk jawaban Agen AI: judul, daftar, tabel, kutipan, blok kode, tebal, miring, kode sebaris, dan tautan http(s).
// Dirender sebagai elemen React (tanpa dangerouslySetInnerHTML), jadi teks dari model tidak bisa menyisipkan HTML atau skrip.

const SEBARIS = /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g;

const sebaris = (teks, buatKunci) => {
  const bagian = teks.split(SEBARIS).filter((b) => b !== '');

  return bagian.map((b) => {
    const kunci = buatKunci();
    if (b.startsWith('`') && b.endsWith('`') && b.length > 2) return <code key={kunci}>{b.slice(1, -1)}</code>;
    if ((b.startsWith('**') && b.endsWith('**') && b.length > 4) || (b.startsWith('__') && b.endsWith('__') && b.length > 4)) return <strong key={kunci}>{b.slice(2, -2)}</strong>;
    if ((b.startsWith('*') && b.endsWith('*') && b.length > 2) || (b.startsWith('_') && b.endsWith('_') && b.length > 2)) return <em key={kunci}>{b.slice(1, -1)}</em>;
    const tautan = b.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (tautan) {
      return (
        <a key={kunci} href={tautan[2]} target="_blank" rel="noopener noreferrer">
          {tautan[1]}
        </a>
      );
    }

    return <React.Fragment key={kunci}>{b}</React.Fragment>;
  });
};

const barisTabel = (baris) =>
  baris
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((s) => s.trim());
const pemisahTabel = (baris) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(baris);

const renderMarkdown = (sumber) => {
  let hitung = 0;
  const buatKunci = () => {
    hitung += 1;

    return `md${hitung}`;
  };
  const baris = String(sumber || '').replace(/\r\n/g, '\n').split('\n');
  const keluar = [];
  let i = 0;

  while (i < baris.length) {
    const b = baris[i];

    // blok kode berpagar ```
    if (/^\s*```/.test(b)) {
      const bahasa = b.replace(/^\s*```/, '').trim();
      const isi = [];
      i += 1;
      while (i < baris.length && !/^\s*```/.test(baris[i])) {
        isi.push(baris[i]);
        i += 1;
      }
      i += 1; // pagar penutup (bila ada)
      if (bahasa.toLowerCase() === 'svg' || /^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(isi.join(String.fromCharCode(10)))) {
        // gambar vektor: ditampilkan sebagai gambar (dengan unduhan), bukan kode
        keluar.push(<KartuSvg key={buatKunci()} kode={isi.join(String.fromCharCode(10))} />);
      } else if (bahasa.toLowerCase() === 'dokumen') {
        // dokumen untuk diunduh (Word, PDF, Excel, ...): spesifikasi JSON diubah menjadi kartu unduhan
        keluar.push(<KartuDokumen key={buatKunci()} kode={isi.join(String.fromCharCode(10))} />);
      } else keluar.push(
        <pre key={buatKunci()} className="ai-kode" data-bahasa={bahasa || undefined}>
          <code>{isi.join('\n')}</code>
        </pre>,
      );
    } else if (/^\s*<svg[\s>]/i.test(b)) {
      // SVG tanpa pagar kode: kumpulkan sampai </svg> (atau akhir teks bila masih dialirkan)
      const isi = [];
      while (i < baris.length) {
        isi.push(baris[i]);
        i += 1;
        if (/<\/svg\s*>/i.test(isi[isi.length - 1])) break;
      }
      keluar.push(<KartuSvg key={buatKunci()} kode={isi.join(String.fromCharCode(10))} />);
    } else if (/^\s*(-{3,}|\*{3,})\s*$/.test(b)) {
      keluar.push(<hr key={buatKunci()} />);
      i += 1;
    } else if (/^#{1,4}\s+/.test(b)) {
      const tingkat = b.match(/^#+/)[0].length;
      const Judul = `h${Math.min(tingkat + 2, 6)}`;
      keluar.push(React.createElement(Judul, { key: buatKunci(), className: 'ai-judul' }, sebaris(b.replace(/^#+\s+/, ''), buatKunci)));
      i += 1;
    } else if (/^\s*>\s?/.test(b)) {
      const isi = [];
      while (i < baris.length && /^\s*>\s?/.test(baris[i])) {
        isi.push(baris[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      keluar.push(<blockquote key={buatKunci()}>{sebaris(isi.join(' '), buatKunci)}</blockquote>);
    } else if (/^\s*([-*+])\s+/.test(b) || /^\s*\d+[.)]\s+/.test(b)) {
      const berurut = /^\s*\d+[.)]\s+/.test(b);
      const butir = [];
      while (i < baris.length && (berurut ? /^\s*\d+[.)]\s+/.test(baris[i]) : /^\s*([-*+])\s+/.test(baris[i]))) {
        butir.push(baris[i].replace(berurut ? /^\s*\d+[.)]\s+/ : /^\s*([-*+])\s+/, ''));
        i += 1;
      }
      const Daftar = berurut ? 'ol' : 'ul';
      keluar.push(
        React.createElement(
          Daftar,
          { key: buatKunci() },
          butir.map((t) => <li key={buatKunci()}>{sebaris(t, buatKunci)}</li>),
        ),
      );
    } else if (b.includes('|') && i + 1 < baris.length && pemisahTabel(baris[i + 1])) {
      const kepala = barisTabel(b);
      i += 2;
      const isi = [];
      while (i < baris.length && baris[i].includes('|') && baris[i].trim() !== '') {
        isi.push(barisTabel(baris[i]));
        i += 1;
      }
      keluar.push(
        <div key={buatKunci()} className="ai-tabel">
          <table>
            <thead>
              <tr>
                {kepala.map((h) => (
                  <th key={buatKunci()}>{sebaris(h, buatKunci)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isi.map((r) => (
                <tr key={buatKunci()}>
                  {r.map((c) => (
                    <td key={buatKunci()}>{sebaris(c, buatKunci)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (b.trim() === '') {
      i += 1;
    } else {
      // paragraf: baris berurutan sampai baris kosong atau awal blok lain
      const isi = [];
      while (i < baris.length && baris[i].trim() !== '' && !/^\s*(```|#{1,4}\s|>\s?|[-*+]\s|\d+[.)]\s|<svg[\s>])/i.test(baris[i])) {
        isi.push(baris[i]);
        i += 1;
      }
      keluar.push(<p key={buatKunci()}>{sebaris(isi.join('\n'), buatKunci)}</p>);
      if (isi.length === 0) i += 1; // jaga-jaga agar tidak berputar tanpa maju
    }
  }

  return keluar;
};

export default renderMarkdown;
