import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { EditorContent, useEditor } from '@tiptap/react';
import { Divider, IconButton, Menu, MenuItem, Tooltip } from '@mui/material';
import UndoIcon from '@mui/icons-material/Undo';
import RedoIcon from '@mui/icons-material/Redo';
import FormatBoldIcon from '@mui/icons-material/FormatBold';
import FormatItalicIcon from '@mui/icons-material/FormatItalic';
import FormatUnderlinedIcon from '@mui/icons-material/FormatUnderlined';
import StrikethroughSIcon from '@mui/icons-material/StrikethroughS';
import FormatColorTextIcon from '@mui/icons-material/FormatColorText';
import FormatColorFillIcon from '@mui/icons-material/FormatColorFill';
import FormatAlignLeftIcon from '@mui/icons-material/FormatAlignLeft';
import FormatAlignCenterIcon from '@mui/icons-material/FormatAlignCenter';
import FormatAlignRightIcon from '@mui/icons-material/FormatAlignRight';
import FormatAlignJustifyIcon from '@mui/icons-material/FormatAlignJustify';
import FormatLineSpacingIcon from '@mui/icons-material/FormatLineSpacing';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered';
import FormatIndentIncreaseIcon from '@mui/icons-material/FormatIndentIncrease';
import FormatIndentDecreaseIcon from '@mui/icons-material/FormatIndentDecrease';
import TableChartIcon from '@mui/icons-material/TableChart';
import InsertPageBreakIcon from '@mui/icons-material/InsertPageBreak';
import FormatClearIcon from '@mui/icons-material/FormatClear';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import CallMergeIcon from '@mui/icons-material/CallMerge';
import CallSplitIcon from '@mui/icons-material/CallSplit';
import BorderAllIcon from '@mui/icons-material/BorderAll';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import SpellcheckIcon from '@mui/icons-material/Spellcheck';
import ImageIcon from '@mui/icons-material/Image';
import { fileKeGambar, JENIS_GAMBAR } from './gambar';
import { LEBAR_TEKS , BARIS_DASAR, cssIsiSurat, FONT_DASAR, PILIHAN_BARIS, PILIHAN_SPASI, SPASI_SESUDAH, TIPE_ANGKA, TIPE_BUTIR, UKURAN_FONT } from './gaya';
import useAxios from '../../../../hooks/useAxios';
import { siapkanFontSurat } from './ukurTeks';
import { ekstensiSurat, terapkanTipeDaftar, ukuranFontAktif } from './ekstensi';
import './SuratEditorV2.scss';

// Editor isi surat v2: pita (ribbon) bertab ala MS Word di atas kertas A4. Tampilan isi memakai CSS yang sama dengan angka pembuat PDF (gaya.js),
// jadi pindah baris, jarak, daftar, dan tabel di sini sama dengan PDF. Keluaran: HTML terbatas (lihat ekstensi.js), dibungkus penanda versi oleh pemanggil.
const CSS_ISI = cssIsiSurat('.sv2');

const WARNA_TEKS = ['#000000', '#434343', '#666666', '#999999', '#c00000', '#ff0000', '#ff9900', '#ffc000', '#00b050', '#00b0f0', '#0070c0', '#002060', '#7030a0', '#ff66cc'];
const WARNA_SOROT = ['#ffff00', '#92d050', '#00ffff', '#ff99cc', '#ffc000', '#d9d9d9'];
const WARNA_SEL = ['#fff2cc', '#e2efda', '#ddebf7', '#fce4d6', '#ededed', '#ffffff'];

const Tombol = ({ judul, aktif, onClick, disabled, children }) => (
  <Tooltip title={judul} arrow enterDelay={400}>
    <span>
      <IconButton size="small" className={`sv2-btn${aktif ? ' aktif' : ''}`} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={onClick} aria-label={judul} aria-pressed={!!aktif}>
        {children}
      </IconButton>
    </span>
  </Tooltip>
);

Tombol.propTypes = { judul: PropTypes.string.isRequired, aktif: PropTypes.bool, onClick: PropTypes.func, disabled: PropTypes.bool, children: PropTypes.node.isRequired };
Tombol.defaultProps = { aktif: false, onClick: () => {}, disabled: false };

// tombol yang membuka menu (daftar pilihan atau isi bebas lewat children sebagai fungsi)
const TombolMenu = ({ judul, ikon, aktif, children, lebar }) => {
  const [jangkar, setJangkar] = useState(null);
  const tutup = () => setJangkar(null);

  return (
    <>
      <Tombol judul={judul} aktif={aktif} onClick={(e) => setJangkar(e.currentTarget)}>
        {ikon}
      </Tombol>
      <Menu anchorEl={jangkar} open={!!jangkar} onClose={tutup} slotProps={{ paper: { sx: { minWidth: lebar } } }} disableAutoFocus disableEnforceFocus>
        {children(tutup)}
      </Menu>
    </>
  );
};

TombolMenu.propTypes = { judul: PropTypes.string.isRequired, ikon: PropTypes.node.isRequired, aktif: PropTypes.bool, children: PropTypes.func.isRequired, lebar: PropTypes.number };
TombolMenu.defaultProps = { aktif: false, lebar: 160 };

const Palet = ({ warna, onPilih, onHapus, labelHapus }) => (
  <div className="sv2-palet">
    <div className="sv2-palet-grid">
      {warna.map((w) => (
        <button key={w} type="button" className="sv2-warna" style={{ background: w }} title={w} onMouseDown={(e) => e.preventDefault()} onClick={() => onPilih(w)} aria-label={w} />
      ))}
    </div>
    <div className="sv2-palet-aksi">
      {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
      <label className="sv2-warna-bebas">
        Lainnya
        <input type="color" onChange={(e) => onPilih(e.target.value)} />
      </label>
      <button type="button" className="sv2-tautan" onMouseDown={(e) => e.preventDefault()} onClick={onHapus}>
        {labelHapus}
      </button>
    </div>
  </div>
);

Palet.propTypes = { warna: PropTypes.arrayOf(PropTypes.string).isRequired, onPilih: PropTypes.func.isRequired, onHapus: PropTypes.func.isRequired, labelHapus: PropTypes.string.isRequired };

const PilihTabel = ({ onPilih }) => {
  const [sorot, setSorot] = useState([0, 0]);
  const BARIS = 6;
  const KOLOM = 8;

  return (
    <div className="sv2-grid-tabel">
      <div className="sv2-grid" onMouseLeave={() => setSorot([0, 0])}>
        {Array.from({ length: BARIS * KOLOM }, (_, i) => {
          const b = Math.floor(i / KOLOM) + 1;
          const k = (i % KOLOM) + 1;

          return <button key={`${b}-${k}`} type="button" className={b <= sorot[0] && k <= sorot[1] ? 'on' : ''} onMouseEnter={() => setSorot([b, k])} onMouseDown={(e) => e.preventDefault()} onClick={() => onPilih(b, k)} aria-label={`${b} baris x ${k} kolom`} />;
        })}
      </div>
      <div className="sv2-grid-ket">{sorot[0] ? `${sorot[0]} baris x ${sorot[1]} kolom` : 'Pilih ukuran tabel'}</div>
    </div>
  );
};

PilihTabel.propTypes = { onPilih: PropTypes.func.isRequired };

const rataAktif = (editor, r) => {
  const a = editor.getAttributes('paragraph').textAlign;
  if (a) return a === r;

  return r === (editor.isActive('table') ? 'left' : 'justify'); // tanpa style: isi surat rata kiri-kanan, isi sel tabel rata kiri
};

const SuratEditorV2 = ({ value, onChange, kopKeterangan, sinkronAwal }) => {
  const [zoom, setZoom] = useState(100);
  const [tabPilih, setTab] = useState('beranda');
  const inputGambar = useRef(null);
  const [aiProses, setAiProses] = useState('');
  const [aiPesan, setAiPesan] = useState(null); // { jenis: 'ok' | 'galat', teks }
  const api = useAxios();
  useEffect(() => {
    siapkanFontSurat(); // font Archivo yang sama dengan PDF, supaya baris dan titik tab di editor sama dengan PDF
  }, []);
  const editor = useEditor({
    extensions: ekstensiSurat,
    content: value || '<p></p>',
    onUpdate: ({ editor: ed }) => onChange(ed.getHTML()),
    // isi lama yang baru dikonversi: HTML hasil konversi segera dikirim ke pemanggil supaya yang tersimpan sama dengan yang tampil
    onCreate: ({ editor: ed }) => {
      if (sinkronAwal) onChange(ed.getHTML());
    },
  });
  if (!editor) return null;
  const jalan = (fn) => () => fn(editor.chain().focus());
  // Alischa: perbaiki otomatis / cek typo pada teks yang diblok (atau seluruh surat bila tidak ada blok). Hanya isi teks yang diganti;
  // format (tebal, miring, ukuran, tabel, daftar) tidak tersentuh, dan hasilnya bisa dibatalkan dengan Ctrl+Z.
  const jalankanAi = async (mode) => {
    if (aiProses) return;
    const { from: dari, to: ke, empty } = editor.state.selection;
    const awal = editor.state.doc;
    const bagian = [];
    awal.nodesBetween(empty ? 0 : dari, empty ? awal.content.size : ke, (node, pos) => {
      if (!node.isText) return;
      const a = Math.max(pos, empty ? 0 : dari);
      const b = Math.min(pos + node.nodeSize, empty ? awal.content.size : ke);
      if (b > a && node.text.slice(a - pos, b - pos).trim()) bagian.push({ a, b, node, teks: node.text.slice(a - pos, b - pos) });
    });
    if (!bagian.length) {
      setAiPesan({ jenis: 'galat', teks: 'Belum ada teks untuk diperiksa.' });

      return;
    }
    setAiProses(mode);
    setAiPesan(null);
    try {
      const { data } = await api.post('dapi/ai/perbaiki-teks', { mode, potongan: bagian.map((x) => x.teks) });
      if (!editor.state.doc.eq(awal)) throw new Error('Isi surat berubah saat Alischa bekerja. Coba lagi.');
      const { tr } = editor.state;
      let ubah = 0;
      for (let i = bagian.length - 1; i >= 0; i -= 1) {
        const baru = data.potongan[i];
        if (typeof baru === 'string' && baru !== bagian[i].teks) {
          tr.replaceWith(bagian[i].a, bagian[i].b, editor.schema.text(baru, bagian[i].node.marks));
          ubah += 1;
        }
      }
      if (ubah) editor.view.dispatch(tr);
      setAiPesan({ jenis: 'ok', teks: ubah ? `Alischa memperbaiki ${ubah} bagian teks (Ctrl+Z untuk membatalkan).` : 'Tidak ada yang perlu diperbaiki.' });
    } catch (e) {
      setAiPesan({ jenis: 'galat', teks: e?.response?.data?.message || e?.message || 'Alischa gagal memeriksa teks.' });
    } finally {
      setAiProses('');
    }
  };
  const ukuran = ukuranFontAktif(editor, FONT_DASAR);
  const ukuranBerikut = (arah) => {
    const urut = UKURAN_FONT;
    const i = urut.findIndex((x) => x >= ukuran);
    const sekarang = i === -1 ? urut.length - 1 : i;
    const baru = urut[Math.max(0, Math.min(urut.length - 1, sekarang + arah))];
    editor.chain().focus().setUkuranFont(baru).run();
  };
  const dalamTabel = editor.isActive('table');
  const dalamGambar = editor.isActive('gambarSurat');
  const gambar = dalamGambar ? editor.getAttributes('gambarSurat') : {};
  const pilihGambar = async (e) => {
    const berkas = Array.from(e.target.files || []);
    e.target.value = '';
    for (let i = 0; i < berkas.length; i += 1) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const g = await fileKeGambar(berkas[i]);
        editor.chain().focus().sisipGambar(g.src, g.lebar).run();
      } catch (err) {
        window.alert(err.message);
      }
    }
  };
  const tab = (tabPilih === 'tabel' && !dalamTabel) || (tabPilih === 'gambar' && !dalamGambar) ? 'beranda' : tabPilih;
  const jarakBaris = editor.getAttributes('paragraph').lineHeight || BARIS_DASAR;
  const kata = editor.storage.characterCount.words();
  const karakter = editor.storage.characterCount.characters();

  return (
    <div className="sv2-editor">
      <style>{CSS_ISI}</style>
      <div className="sv2-judul">
        <span className="sv2-judul-nama">Isi Surat</span>
        <span className="sv2-qat">
          <Tombol judul="Urungkan (Ctrl+Z)" disabled={!editor.can().undo()} onClick={jalan((c) => c.undo().run())}>
            <UndoIcon fontSize="small" />
          </Tombol>
          <Tombol judul="Ulangi (Ctrl+Y)" disabled={!editor.can().redo()} onClick={jalan((c) => c.redo().run())}>
            <RedoIcon fontSize="small" />
          </Tombol>
        </span>
      </div>
      <div className="sv2-tabbar" role="tablist">
        {[['beranda', 'Tools']].map(([k, n]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'aktif' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => setTab(k)}>
            {n}
          </button>
        ))}
        {dalamTabel ? (
          <button type="button" role="tab" aria-selected={tab === 'tabel'} className={`sv2-tab-konteks${tab === 'tabel' ? ' aktif' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => setTab('tabel')}>
            Tata Letak Tabel
          </button>
        ) : null}
        {dalamGambar ? (
          <button type="button" role="tab" aria-selected={tab === 'gambar'} className={`sv2-tab-konteks${tab === 'gambar' ? ' aktif' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => setTab('gambar')}>
            Format Gambar
          </button>
        ) : null}
      </div>
      <input ref={inputGambar} type="file" accept={JENIS_GAMBAR.join(',')} multiple hidden onChange={pilihGambar} />
      <div className="sv2-pita-wadah">
      {tab === 'gambar' ? (
        <div className="sv2-pita" role="toolbar" aria-label="Format gambar">
          <div className="sv2-grup">
            <div className="sv2-grup-isi">
              {[25, 50, 75, 100].map((p) => (
                <Tombol key={p} judul={`Lebar ${p}% dari lebar teks`} aktif={Math.abs((gambar.lebar || 0) - (LEBAR_TEKS * p) / 100) < 1} onClick={jalan((c) => c.aturGambar({ lebar: Math.round(((LEBAR_TEKS * p) / 100) * 10) / 10 }).run())}>
                  <span className="sv2-teks-btn">{p}%</span>
                </Tombol>
              ))}
            </div>
            <div className="sv2-grup-nama">Ukuran</div>
          </div>
          <div className="sv2-grup">
            <div className="sv2-grup-isi">
              <Tombol judul="Rata kiri" aktif={gambar.rata === 'left'} onClick={jalan((c) => c.aturGambar({ rata: 'left' }).run())}>
                <FormatAlignLeftIcon fontSize="small" />
              </Tombol>
              <Tombol judul="Rata tengah" aktif={gambar.rata === 'center'} onClick={jalan((c) => c.aturGambar({ rata: 'center' }).run())}>
                <FormatAlignCenterIcon fontSize="small" />
              </Tombol>
              <Tombol judul="Rata kanan" aktif={gambar.rata === 'right'} onClick={jalan((c) => c.aturGambar({ rata: 'right' }).run())}>
                <FormatAlignRightIcon fontSize="small" />
              </Tombol>
            </div>
            <div className="sv2-grup-nama">Posisi</div>
          </div>
          <div className="sv2-grup">
            <div className="sv2-grup-isi">
              <Tombol judul="Hapus gambar (Delete)" onClick={jalan((c) => c.deleteSelection().run())}>
                <DeleteOutlineIcon fontSize="small" />
              </Tombol>
            </div>
            <div className="sv2-grup-nama">Hapus</div>
          </div>
        </div>
      ) : null}
      {tab === 'beranda' ? (
        <div className="sv2-pita" role="toolbar">
          <div className="sv2-grup">
            <div className="sv2-grup-isi">
        <div className="sv2-ukuran" title="Ukuran huruf (pt)">
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => ukuranBerikut(-1)} aria-label="Kecilkan huruf">
            −
          </button>
          <TombolMenu judul="Ukuran huruf" ikon={<span className="sv2-ukuran-nilai">{ukuran}</span>} lebar={72}>
            {(tutup) =>
              UKURAN_FONT.map((u) => (
                <MenuItem
                  key={u}
                  selected={u === ukuran}
                  onClick={() => {
                    editor.chain().focus().setUkuranFont(u).run();
                    tutup();
                  }}
                >
                  {u}
                </MenuItem>
              ))
            }
          </TombolMenu>
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => ukuranBerikut(1)} aria-label="Besarkan huruf">
            +
          </button>
        </div>
        <Tombol judul="Tebal (Ctrl+B)" aktif={editor.isActive('bold')} onClick={jalan((c) => c.toggleBold().run())}>
          <FormatBoldIcon fontSize="small" />
        </Tombol>
        <Tombol judul="Miring (Ctrl+I)" aktif={editor.isActive('italic')} onClick={jalan((c) => c.toggleItalic().run())}>
          <FormatItalicIcon fontSize="small" />
        </Tombol>
        <Tombol judul="Garis bawah (Ctrl+U)" aktif={editor.isActive('underline')} onClick={jalan((c) => c.toggleUnderline().run())}>
          <FormatUnderlinedIcon fontSize="small" />
        </Tombol>
        <Tombol judul="Coret" aktif={editor.isActive('strike')} onClick={jalan((c) => c.toggleStrike().run())}>
          <StrikethroughSIcon fontSize="small" />
        </Tombol>
        <TombolMenu judul="Warna teks" ikon={<FormatColorTextIcon fontSize="small" style={{ color: editor.getAttributes('textStyle').color || undefined }} />} lebar={210}>
          {(tutup) => (
            <Palet
              warna={WARNA_TEKS}
              labelHapus="Hitam (bawaan)"
              onPilih={(w) => {
                editor.chain().focus().setColor(w).run();
                tutup();
              }}
              onHapus={() => {
                editor.chain().focus().unsetColor().run();
                tutup();
              }}
            />
          )}
        </TombolMenu>
        <TombolMenu judul="Sorot teks" aktif={editor.isActive('highlight')} ikon={<FormatColorFillIcon fontSize="small" />} lebar={210}>
          {(tutup) => (
            <Palet
              warna={WARNA_SOROT}
              labelHapus="Hapus sorotan"
              onPilih={(w) => {
                editor.chain().focus().setHighlight({ color: w }).run();
                tutup();
              }}
              onHapus={() => {
                editor.chain().focus().unsetHighlight().run();
                tutup();
              }}
            />
          )}
        </TombolMenu>
<Tombol judul="Bersihkan format" onClick={jalan((c) => c.bersihkanFormat().run())}>
<FormatClearIcon fontSize="small" />
</Tombol>
            </div>
            <div className="sv2-grup-nama">Font</div>
          </div>
          <div className="sv2-grup">
            <div className="sv2-grup-isi">
        <Tombol judul="Rata kiri" aktif={rataAktif(editor, 'left')} onClick={jalan((c) => c.setTextAlign('left').run())}>
          <FormatAlignLeftIcon fontSize="small" />
        </Tombol>
        <Tombol judul="Rata tengah" aktif={rataAktif(editor, 'center')} onClick={jalan((c) => c.setTextAlign('center').run())}>
          <FormatAlignCenterIcon fontSize="small" />
        </Tombol>
        <Tombol judul="Rata kanan" aktif={rataAktif(editor, 'right')} onClick={jalan((c) => c.setTextAlign('right').run())}>
          <FormatAlignRightIcon fontSize="small" />
        </Tombol>
        <Tombol judul="Rata kiri-kanan" aktif={rataAktif(editor, 'justify')} onClick={jalan((c) => c.setTextAlign('justify').run())}>
          <FormatAlignJustifyIcon fontSize="small" />
        </Tombol>
        <TombolMenu judul="Jarak baris dan paragraf" ikon={<FormatLineSpacingIcon fontSize="small" />} lebar={200}>
          {(tutup) => [
            ...PILIHAN_BARIS.map((v) => (
              <MenuItem
                key={v}
                selected={+jarakBaris === v}
                onClick={() => {
                  editor.chain().focus().setJarakBaris(v).run();
                  tutup();
                }}
              >
                {v === BARIS_DASAR ? `${v} (standar surat)` : v}
              </MenuItem>
            )),
            <Divider key="d" />,
            ...PILIHAN_SPASI.map((v) => (
              <MenuItem
                key={`sa${v}`}
                onClick={() => {
                  editor.chain().focus().setJarakBawah(v).run();
                  tutup();
                }}
              >
                {v === SPASI_SESUDAH ? `Spasi setelah paragraf ${v}pt (bawaan)` : `Spasi setelah paragraf ${v}pt`}
              </MenuItem>
            )),
          ]}
        </TombolMenu>
        <TombolMenu judul="Daftar berbutir" aktif={editor.isActive('bulletList')} ikon={<FormatListBulletedIcon fontSize="small" />} lebar={170}>
          {(tutup) => [
            <MenuItem
              key="toggle"
              onClick={() => {
                editor.chain().focus().toggleBulletList().run();
                tutup();
              }}
            >
              {editor.isActive('bulletList') ? 'Hapus daftar' : 'Daftar berbutir'}
            </MenuItem>,
            <Divider key="d" />,
            ...Object.entries(TIPE_BUTIR).map(([t, nama]) => (
              <MenuItem
                key={t}
                onClick={() => {
                  terapkanTipeDaftar(editor, t);
                  tutup();
                }}
              >
                {nama}
              </MenuItem>
            )),
          ]}
        </TombolMenu>
        <TombolMenu judul="Daftar bernomor" aktif={editor.isActive('orderedList')} ikon={<FormatListNumberedIcon fontSize="small" />} lebar={170}>
          {(tutup) => [
            <MenuItem
              key="toggle"
              onClick={() => {
                editor.chain().focus().toggleOrderedList().run();
                tutup();
              }}
            >
              {editor.isActive('orderedList') ? 'Hapus daftar' : 'Daftar bernomor'}
            </MenuItem>,
            <Divider key="d" />,
            ...Object.entries(TIPE_ANGKA).map(([t, nama]) => (
              <MenuItem
                key={t}
                onClick={() => {
                  terapkanTipeDaftar(editor, t);
                  tutup();
                }}
              >
                {nama}
              </MenuItem>
            )),
          ]}
        </TombolMenu>
        <Tombol judul="Kurangi indentasi (Shift+Tab)" onClick={jalan((c) => c.tambahIndent(-1).run())}>
          <FormatIndentDecreaseIcon fontSize="small" />
        </Tombol>
        <Tombol judul="Tambah indentasi (Tab)" onClick={jalan((c) => c.tambahIndent(1).run())}>
          <FormatIndentIncreaseIcon fontSize="small" />
        </Tombol>
            </div>
            <div className="sv2-grup-nama">Paragraf</div>
          </div>
          <div className="sv2-grup">
            <div className="sv2-grup-isi">
        <Tombol judul="Sisipkan gambar (atau tempel / seret gambar ke surat)" onClick={() => inputGambar.current && inputGambar.current.click()}>
          <ImageIcon fontSize="small" />
        </Tombol>
        <TombolMenu judul="Sisipkan tabel" aktif={dalamTabel} ikon={<TableChartIcon fontSize="small" />} lebar={210}>
          {(tutup) => (
            <PilihTabel
              onPilih={(b, k) => {
                editor.chain().focus().insertTable({ rows: b, cols: k, withHeaderRow: false }).run();
                tutup();
              }}
            />
          )}
        </TombolMenu>
        <Tombol judul="Sisipkan halaman baru" onClick={jalan((c) => c.sisipPemisahHalaman().run())}>
          <InsertPageBreakIcon fontSize="small" />
        </Tombol>
            </div>
            <div className="sv2-grup-nama">Sisip</div>
          </div>
          <div className="sv2-grup">
            <div className="sv2-grup-isi">
        <TombolMenu judul="Lainnya" ikon={<MoreVertIcon fontSize="small" />} lebar={230}>
          {(tutup) => [
            <MenuItem
              key="first"
              selected={!!editor.getAttributes('paragraph').firstLine}
              onClick={() => {
                editor.chain().focus().toggleBarisPertama().run();
                tutup();
              }}
            >
              Menjorok pada baris pertama
            </MenuItem>,
            <MenuItem
              key="clear"
              onClick={() => {
                editor.chain().focus().bersihkanFormat().run();
                tutup();
              }}
            >
              Bersihkan format
            </MenuItem>,
          ]}
        </TombolMenu>
            </div>
            <div className="sv2-grup-nama">Lainnya</div>
          </div>
          <div className="sv2-grup">
            <div className="sv2-grup-isi">
        <Tombol judul="Perbaiki otomatis dengan Alischa (ejaan, tanda baca, bahasa surat dinas; blok teks untuk sebagian saja)" disabled={!!aiProses} onClick={() => jalankanAi('perbaiki')}>
          <AutoFixHighIcon fontSize="small" />
        </Tombol>
        <Tombol judul="Cek typo dengan Alischa (hanya salah ketik dan ejaan)" disabled={!!aiProses} onClick={() => jalankanAi('typo')}>
          <SpellcheckIcon fontSize="small" />
        </Tombol>
            </div>
            <div className="sv2-grup-nama">Editor (Alischa)</div>
          </div>
        </div>
      ) : null}
      {dalamTabel && tab === 'tabel' ? (
        <div className="sv2-pita" role="toolbar" aria-label="Pemformatan tabel">
          <Tombol judul="Tambah baris di atas" onClick={jalan((c) => c.addRowBefore().run())}>
            <span className="sv2-teks-btn">+ Baris ↑</span>
          </Tombol>
          <Tombol judul="Tambah baris di bawah" onClick={jalan((c) => c.addRowAfter().run())}>
            <span className="sv2-teks-btn">+ Baris ↓</span>
          </Tombol>
          <Tombol judul="Tambah kolom di kiri" onClick={jalan((c) => c.addColumnBefore().run())}>
            <span className="sv2-teks-btn">+ Kolom ←</span>
          </Tombol>
          <Tombol judul="Tambah kolom di kanan" onClick={jalan((c) => c.addColumnAfter().run())}>
            <span className="sv2-teks-btn">+ Kolom →</span>
          </Tombol>
          <Divider orientation="vertical" flexItem className="sv2-pemisah" />
          <Tombol judul="Hapus baris" onClick={jalan((c) => c.deleteRow().run())}>
            <span className="sv2-teks-btn">− Baris</span>
          </Tombol>
          <Tombol judul="Hapus kolom" onClick={jalan((c) => c.deleteColumn().run())}>
            <span className="sv2-teks-btn">− Kolom</span>
          </Tombol>
          <Divider orientation="vertical" flexItem className="sv2-pemisah" />
          <Tombol judul="Gabungkan sel yang dipilih" disabled={!editor.can().mergeCells()} onClick={jalan((c) => c.mergeCells().run())}>
            <CallMergeIcon fontSize="small" />
          </Tombol>
          <Tombol judul="Pisahkan sel" disabled={!editor.can().splitCell()} onClick={jalan((c) => c.splitCell().run())}>
            <CallSplitIcon fontSize="small" />
          </Tombol>
          <Tombol judul="Baris judul (tebal)" aktif={editor.isActive('tableHeader')} onClick={jalan((c) => c.toggleHeaderRow().run())}>
            <span className="sv2-teks-btn">Judul</span>
          </Tombol>
          <TombolMenu judul="Warna latar sel" ikon={<FormatColorFillIcon fontSize="small" />} lebar={210}>
            {(tutup) => (
              <Palet
                warna={WARNA_SEL}
                labelHapus="Tanpa warna"
                onPilih={(w) => {
                  editor.chain().focus().setCellAttribute('backgroundColor', w).run();
                  tutup();
                }}
                onHapus={() => {
                  editor.chain().focus().setCellAttribute('backgroundColor', null).run();
                  tutup();
                }}
              />
            )}
          </TombolMenu>
          <Tombol judul="Tampilkan atau sembunyikan garis tabel" aktif={editor.getAttributes('table').border !== '0'} onClick={jalan((c) => c.updateAttributes('table', { border: editor.getAttributes('table').border === '0' ? '1' : '0' }).run())}>
            <BorderAllIcon fontSize="small" />
          </Tombol>
          <Tombol judul="Hapus tabel" onClick={jalan((c) => c.deleteTable().run())}>
            <DeleteOutlineIcon fontSize="small" />
          </Tombol>
        </div>
      ) : null}

      </div>
      <div className="sv2-latar">
        <div className="sv2-kertas" style={{ zoom: zoom / 100 }}>
          {kopKeterangan ? <div className="sv2-pra">{kopKeterangan}</div> : null}
          <EditorContent editor={editor} className="sv2" />
          {kopKeterangan ? <div className="sv2-pra sv2-pra-bawah">Hormat kami, tanda tangan, dan tembusan ditambahkan otomatis pada PDF.</div> : null}
        </div>
      </div>
      <div className="sv2-status">
        {aiProses ? <strong>Alischa sedang memeriksa… · </strong> : null}
        {aiPesan ? <strong style={{ color: aiPesan.jenis === 'galat' ? '#c00000' : '#1b7a3d' }}>{aiPesan.teks} · </strong> : null}
        <span className="sv2-status-kiri">{kata} kata · {karakter} karakter</span>
        <span className="sv2-status-zoom">
          <button type="button" onClick={() => setZoom((z) => Math.max(50, z - 10))} aria-label="Perkecil">
            −
          </button>
          <input type="range" min="50" max="200" step="10" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" />
          <button type="button" onClick={() => setZoom((z) => Math.min(200, z + 10))} aria-label="Perbesar">
            +
          </button>
          <span className="sv2-status-persen">{zoom}%</span>
        </span>
        Tab = titik tab · Ctrl+B tebal · Ctrl+I miring · Ctrl+U garis bawah · Isi tersimpan otomatis sebagai draf di browser ini
      </div>
    </div>
  );
};

SuratEditorV2.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  kopKeterangan: PropTypes.string,
  sinkronAwal: PropTypes.bool,
};
SuratEditorV2.defaultProps = { value: '', kopKeterangan: '', sinkronAwal: false };

export default SuratEditorV2;
