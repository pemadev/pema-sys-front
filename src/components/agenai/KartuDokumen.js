import React, { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import MaterialIcon from '@material/react-material-icon';
import { bacaSpesifikasi, polos, punyaTabel, unduhCsv, unduhDocx, unduhMarkdown, unduhPdf, unduhXlsx } from './dokumen';

// Dokumen buatan Sleding (blok ```dokumen): pratinjau singkat dan unduhan Word, PDF, Excel, CSV, Markdown.
// Berkas dibuat di peramban dari spesifikasi JSON; isinya hanya teks dan tabel.

const KartuDokumen = ({ kode }) => {
  const spek = useMemo(() => bacaSpesifikasi(kode), [kode]);
  const [sibuk, setSibuk] = useState('');
  const [galat, setGalat] = useState('');
  const [lihatKode, setLihatKode] = useState(false);

  // belum lengkap (masih dialirkan) atau tidak valid
  if (!spek) {
    return (
      <div className="ai-dok ai-dok--proses">
        <MaterialIcon icon="description" />
        <span>Menyusun dokumen…</span>
        <pre className="ai-kode" data-bahasa="dokumen" hidden>
          <code>{kode}</code>
        </pre>
      </div>
    );
  }

  const jalankan = async (kunci, fungsi) => {
    setGalat('');
    setSibuk(kunci);
    try {
      await fungsi(spek);
    } catch (e) {
      setGalat('Berkas gagal dibuat. Coba format lain atau minta Sleding menyusun ulang.');
    } finally {
      setSibuk('');
    }
  };

  const tabel = punyaTabel(spek);
  const pilihan = [
    { kunci: 'docx', label: 'Word', ikon: 'article', fungsi: unduhDocx },
    { kunci: 'pdf', label: 'PDF', ikon: 'picture_as_pdf', fungsi: unduhPdf },
    ...(tabel
      ? [
          { kunci: 'xlsx', label: 'Excel', ikon: 'table_chart', fungsi: unduhXlsx },
          { kunci: 'csv', label: 'CSV', ikon: 'grid_on', fungsi: unduhCsv },
        ]
      : []),
    { kunci: 'md', label: 'Markdown', ikon: 'notes', fungsi: unduhMarkdown },
  ];
  const ringkas = spek.blok.filter((b) => b.jenis === 'judul' || b.jenis === 'paragraf').slice(0, 3);
  const jumlahTabel = spek.blok.filter((b) => b.jenis === 'tabel').length;

  return (
    <div className="ai-dok">
      <div className="ai-dok__kepala">
        <MaterialIcon icon="description" />
        <div>
          <strong>{polos(spek.judul)}</strong>
          <small>
            {spek.namaFile} · {spek.blok.length} bagian{jumlahTabel ? ` · ${jumlahTabel} tabel` : ''}
          </small>
        </div>
      </div>
      {ringkas.length ? (
        <div className="ai-dok__ringkas">
          {ringkas.map((b, i) => (
            // eslint-disable-next-line react/no-array-index-key
            <p key={`r${i}`} className={b.jenis === 'judul' ? 'judul' : undefined}>
              {polos(b.teks)}
            </p>
          ))}
        </div>
      ) : null}
      <div className="ai-dok__aksi">
        {pilihan.map((o) => (
          <button key={o.kunci} type="button" onClick={() => jalankan(o.kunci, o.fungsi)} disabled={!!sibuk} title={`Unduh sebagai ${o.label}`}>
            <MaterialIcon icon={sibuk === o.kunci ? 'hourglass_top' : o.ikon} /> {o.label}
          </button>
        ))}
        <button type="button" onClick={() => setLihatKode((v) => !v)} aria-pressed={lihatKode}>
          <MaterialIcon icon="code" /> {lihatKode ? 'Sembunyikan' : 'Sumber'}
        </button>
      </div>
      {galat ? <div className="ai-dok__galat">{galat}</div> : null}
      {lihatKode ? (
        <pre className="ai-kode" data-bahasa="json">
          <code>{kode}</code>
        </pre>
      ) : null}
    </div>
  );
};

KartuDokumen.propTypes = { kode: PropTypes.string.isRequired };

export default KartuDokumen;
