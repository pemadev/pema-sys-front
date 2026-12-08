import { Extension, Node } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import TextStyle from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import Table, { TableView } from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import Placeholder from '@tiptap/extension-placeholder';
import CharacterCount from '@tiptap/extension-character-count';
import { keUkuranPt, keWarna } from './htmlKePdfmake';
import { fileKeGambar } from './gambar';
import { BARIS_DASAR, MAKS_INDENT, TIPE_ANGKA, TIPE_BUTIR } from './gaya';

// Ekstensi editor surat v2. Format disimpan sebagai atribut data-* (bukan style inline) yang dibaca juga oleh htmlKePdfmake.js dan ditampilkan
// oleh cssIsiSurat() di gaya.js, supaya editor, HTML tersimpan, dan PDF memakai aturan yang sama.

/** ukuran font (pt) pada mark textStyle: <span style="font-size: 12pt"> */
export const UkuranFont = Extension.create({
  name: 'ukuranFont',
  addGlobalAttributes() {
    return [
      {
        types: ['textStyle'],
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (el) => {
              const pt = keUkuranPt(el.style && el.style.fontSize);

              return pt ? +pt.toFixed(2) : null;
            },
            renderHTML: (a) => (a.fontSize ? { style: `font-size: ${a.fontSize}pt` } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setUkuranFont:
        (pt) =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontSize: pt }).run(),
      hapusUkuranFont:
        () =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontSize: null }).removeEmptyTextStyle().run(),
    };
  },
});

/** nilai pt terpilih pada selection (kosong = ukuran dasar) */
export const ukuranFontAktif = (editor, dasar) => {
  const v = editor.getAttributes('textStyle').fontSize;

  return v ? Number(v) : dasar;
};

/** format paragraf: jarak baris, indentasi, indentasi baris pertama, jarak bawah (atribut data-lh, data-indent, data-first, data-sa) */
export const FormatParagraf = Extension.create({
  name: 'formatParagraf',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph'],
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-lh') || null,
            renderHTML: (a) => (a.lineHeight && +a.lineHeight !== BARIS_DASAR ? { 'data-lh': a.lineHeight } : {}),
          },
          indent: {
            default: 0,
            parseHTML: (el) => parseInt(el.getAttribute('data-indent') || '0', 10) || 0,
            renderHTML: (a) => (a.indent ? { 'data-indent': a.indent } : {}),
          },
          firstLine: {
            default: false,
            parseHTML: (el) => el.getAttribute('data-first') === '1',
            renderHTML: (a) => (a.firstLine ? { 'data-first': '1' } : {}),
          },
          spaceAfter: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-sa') || null,
            renderHTML: (a) => (a.spaceAfter !== null && a.spaceAfter !== undefined && a.spaceAfter !== '' ? { 'data-sa': a.spaceAfter } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setJarakBaris:
        (v) =>
        ({ commands }) =>
          commands.updateAttributes('paragraph', { lineHeight: String(v) }),
      setJarakBawah:
        (v) =>
        ({ commands }) =>
          commands.updateAttributes('paragraph', { spaceAfter: String(v) }),
      toggleBarisPertama:
        () =>
        ({ editor, commands }) =>
          commands.updateAttributes('paragraph', { firstLine: !editor.getAttributes('paragraph').firstLine }),
      tambahIndent:
        (delta) =>
        ({ editor, commands }) => {
          if (editor.isActive('listItem')) return delta > 0 ? commands.sinkListItem('listItem') : commands.liftListItem('listItem');
          const sekarang = editor.getAttributes('paragraph').indent || 0;

          return commands.updateAttributes('paragraph', { indent: Math.max(0, Math.min(MAKS_INDENT, sekarang + delta)) });
        },
      bersihkanFormat:
        () =>
        ({ chain }) =>
          chain().unsetAllMarks().updateAttributes('paragraph', { lineHeight: null, indent: 0, firstLine: false, spaceAfter: null }).unsetTextAlign().run(),
    };
  },
  addKeyboardShortcuts() {
    return {
      // Tab di paragraf biasa = sisipkan karakter tab (titik tab), seperti di MS Word; di tabel pindah sel, di awal butir daftar menjorokkan butir
      Tab: ({ editor }) => {
        if (editor.isActive('table')) return false;
        if (editor.isActive('listItem') && editor.state.selection.$from.parentOffset === 0) return false;

        return editor.commands.sisipTab();
      },
      // Shift+Tab: hapus tab tepat sebelum kursor; bila tidak ada, kurangi indentasi
      'Shift-Tab': ({ editor }) => {
        if (editor.isActive('table')) return false;
        const { $from, empty } = editor.state.selection;
        if (empty && $from.nodeBefore && $from.nodeBefore.type.name === 'tabSurat') {
          return editor.commands.deleteRange({ from: $from.pos - 1, to: $from.pos });
        }
        if (editor.isActive('listItem')) return false;

        return editor.commands.tambahIndent(-1);
      },
    };
  },
});

/** karakter tab: <span data-tab="1">	</span>; berhenti di kelipatan TAB_PT (CSS tab-size di gaya.js, dihitung ulang oleh htmlKePdfmake.js untuk PDF) */
export const TabSurat = Node.create({
  name: 'tabSurat',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: false,
  parseHTML() {
    return [{ tag: 'span[data-tab]' }];
  },
  renderHTML() {
    return ['span', { 'data-tab': '1', class: 'sv2-tab' }, '	'];
  },
  renderText() {
    return '	';
  },
  addCommands() {
    return {
      sisipTab:
        () =>
        ({ commands }) =>
          commands.insertContent({ type: this.name }),
    };
  },
});

/** gambar blok: <img src="data:..." data-w="lebar pt" data-align="left|center|right"> */
export const GambarSurat = Node.create({
  name: 'gambarSurat',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      src: { default: null, parseHTML: (el) => el.getAttribute('src') },
      lebar: { default: 200, parseHTML: (el) => parseFloat(el.getAttribute('data-w')) || 200 },
      rata: { default: 'left', parseHTML: (el) => el.getAttribute('data-align') || 'left' },
    };
  },
  parseHTML() {
    return [{ tag: 'img[src^="data:image/"]' }];
  },
  renderHTML({ node }) {
    const { src, lebar, rata } = node.attrs;

    return ['img', { src, 'data-w': lebar, 'data-align': rata, style: `width: ${lebar}pt` }];
  },
  addCommands() {
    return {
      sisipGambar:
        (src, lebar) =>
        ({ commands }) =>
          commands.insertContent([{ type: this.name, attrs: { src, lebar } }, { type: 'paragraph' }]),
      aturGambar:
        (attrs) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, attrs),
    };
  },
  addProseMirrorPlugins() {
    const { editor } = this;
    const sisip = (files) => {
      const berkas = Array.from(files || []).filter((f) => f.type.startsWith('image/'));
      if (!berkas.length) return false;
      berkas.forEach((f) =>
        fileKeGambar(f)
          .then((g) => editor.chain().focus().sisipGambar(g.src, g.lebar).run())
          .catch((e) => window.alert(e.message)),
      );

      return true;
    };

    return [new Plugin({ props: { handlePaste: (v, e) => sisip(e.clipboardData && e.clipboardData.files), handleDrop: (v, e) => sisip(e.dataTransfer && e.dataTransfer.files) } })];
  },
});

/** daftar terdekat dari kursor (bullet/ordered), untuk mengganti tipenya tanpa menyentuh daftar di atasnya */
const daftarTerdekat = (state) => {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d -= 1) {
    const n = $from.node(d);
    if (n.type.name === 'bulletList' || n.type.name === 'orderedList') return { node: n, pos: $from.before(d) };
  }

  return null;
};

/** tipe penanda daftar (data-list-type): decimal, lower-alpha, upper-alpha, lower-roman, upper-roman, disc, circle, square */
export const TipeDaftar = Extension.create({
  name: 'tipeDaftar',
  addGlobalAttributes() {
    return [
      {
        types: ['bulletList', 'orderedList'],
        attributes: {
          listType: {
            default: null,
            parseHTML: (el) => {
              const t = el.getAttribute('data-list-type') || (el.style && el.style.listStyleType) || '';

              return TIPE_ANGKA[t] || TIPE_BUTIR[t] ? t : null;
            },
            renderHTML: (a) => (a.listType ? { 'data-list-type': a.listType } : {}),
          },
        },
      },
    ];
  },
});

/**
 * Terapkan tipe penanda pada daftar di kursor: tipe angka -> daftar bernomor, tipe butir -> daftar butir; bila sedang di jenis daftar lain,
 * daftarnya diubah jenisnya dulu. Hanya daftar terdekat yang berubah (daftar induknya tidak).
 */
export const terapkanTipeDaftar = (editor, tipe) => {
  const angka = !!TIPE_ANGKA[tipe];
  if (!editor.isActive(angka ? 'orderedList' : 'bulletList')) {
    const ok = angka ? editor.chain().focus().toggleOrderedList().run() : editor.chain().focus().toggleBulletList().run();
    if (!ok) return false;
  }
  const d = daftarTerdekat(editor.state);
  if (!d) return false;
  editor.view.dispatch(editor.state.tr.setNodeMarkup(d.pos, undefined, { ...d.node.attrs, listType: tipe }));
  editor.view.focus();

  return true;
};

/** pemisah halaman manual: <div data-page-break="1" class="sv2-halaman"></div> */
export const PemisahHalaman = Node.create({
  name: 'pemisahHalaman',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: false,
  parseHTML() {
    return [{ tag: 'div[data-page-break]' }];
  },
  renderHTML() {
    return ['div', { 'data-page-break': '1', class: 'sv2-halaman' }];
  },
  addCommands() {
    return {
      sisipPemisahHalaman:
        () =>
        ({ commands }) =>
          commands.insertContent([{ type: this.name }, { type: 'paragraph' }]),
    };
  },
});

// tampilan tabel di editor: TableView bawaan tidak memuat atribut node ke elemen <table>, jadi data-border ditambahkan di sini agar CSS
// (tabel tanpa garis) berlaku di editor seperti di PDF
class TabelViewSurat extends TableView {
  constructor(node, cellMinWidth) {
    super(node, cellMinWidth);
    this.tandaiGaris(node);
  }

  update(node) {
    const ok = super.update(node);
    if (ok) this.tandaiGaris(node);

    return ok;
  }

  tandaiGaris(node) {
    if (node.attrs.border === '0') this.table.setAttribute('data-border', '0');
    else this.table.removeAttribute('data-border');
  }
}

// tabel: atribut data-border="0" untuk tabel tanpa garis; warna latar sel dari style background-color
const TabelSurat = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      border: {
        default: '1',
        parseHTML: (el) => (el.getAttribute('data-border') === '0' ? '0' : '1'),
        renderHTML: (a) => (a.border === '0' ? { 'data-border': '0' } : {}),
      },
    };
  },
});

const atributLatarSel = {
  backgroundColor: {
    default: null,
    parseHTML: (el) => keWarna(el.style && el.style.backgroundColor) || null,
    renderHTML: (a) => (a.backgroundColor ? { style: `background-color: ${a.backgroundColor}` } : {}),
  },
};
const SelSurat = TableCell.extend({
  addAttributes() {
    return { ...this.parent?.(), ...atributLatarSel };
  },
});
const SelJudulSurat = TableHeader.extend({
  addAttributes() {
    return { ...this.parent?.(), ...atributLatarSel };
  },
});

/**
 * Bersihkan HTML dari clipboard MS Word sebelum dibaca editor: buang sampah Word (o:p, komentar, style, tag XML), ubah penanda tab Word
 * (mso-tab-count) menjadi tab, dan susun paragraf berdaftar Word (mso-list) menjadi <ul>/<ol> bertingkat. Gaya yang dipahami editor
 * (tebal, miring, garis bawah, warna, ukuran font, rata, tabel beserta gabung sel) tetap terbawa lewat atribut style aslinya.
 */
export const bersihkanHtmlWord = (html) => {
  if (!/mso-|class="?Mso|<o:p|urn:schemas-microsoft-com/i.test(html)) return html;
  const doc = new window.DOMParser().parseFromString(html.replace(/<!--[\s\S]*?-->/g, ''), 'text/html');
  const { body } = doc;
  body.querySelectorAll('style, script, meta, link, xml, o\\:p, w\\:sdt').forEach((e) => e.remove());
  // penanda tab Word
  body.querySelectorAll('span').forEach((sp) => {
    if (/mso-tab-count/i.test(sp.getAttribute('style') || '')) {
      const t = doc.createElement('span');
      t.setAttribute('data-tab', '1');
      sp.replaceWith(t);
    }
  });
  // paragraf berdaftar
  const butir = [...body.querySelectorAll('p')].filter((p) => /mso-list\s*:\s*(?!none)/i.test(p.getAttribute('style') || '') && !/mso-list\s*:\s*none/i.test(p.getAttribute('style') || ''));
  let akhir = null;
  let tumpukan = [];
  butir.forEach((p) => {
    const gaya = p.getAttribute('style') || '';
    const tingkat = parseInt((/level(\d+)/i.exec(gaya) || [0, 1])[1], 10) || 1;
    const penanda = p.querySelector('span[style*="mso-list:Ignore" i], span[style*="mso-list: Ignore" i]');
    const label = penanda ? penanda.textContent.replace(/\u00a0/g, '').trim() : '';
    if (penanda) penanda.remove();
    const urut = /^(\(?[0-9]+|\(?[a-zA-Z]|[ivxlcdmIVXLCDM]+)[.)]$/.test(label);
    // lanjutkan daftar sebelumnya hanya bila paragraf ini berurutan langsung setelahnya
    const berurutan = akhir && akhir.nextElementSibling === p;
    if (!berurutan) tumpukan = [];
    while (tumpukan.length > tingkat) tumpukan.pop();
    while (tumpukan.length < tingkat) {
      const ul = doc.createElement(urut ? 'ol' : 'ul');
      if (tumpukan.length === 0) p.before(ul);
      else {
        const induk = tumpukan[tumpukan.length - 1].lastElementChild || tumpukan[tumpukan.length - 1].appendChild(doc.createElement('li'));
        induk.appendChild(ul);
      }
      tumpukan.push(ul);
    }
    const li = doc.createElement('li');
    const isi = doc.createElement('p');
    isi.innerHTML = p.innerHTML;
    li.appendChild(isi);
    tumpukan[tumpukan.length - 1].appendChild(li);
    [akhir] = tumpukan;
    p.remove();
  });
  // paragraf kosong buatan Word (hanya &nbsp;) tetap menjadi baris kosong; hapus atribut class Word
  body.querySelectorAll('[class]').forEach((e) => e.removeAttribute('class'));

  return body.innerHTML;
};

export const TempelWord = Extension.create({
  name: 'tempelWord',
  addProseMirrorPlugins() {
    return [new Plugin({ props: { transformPastedHTML: (html) => bersihkanHtmlWord(html) } })];
  },
});

/** seluruh ekstensi editor surat v2 */
export const ekstensiSurat = [
  StarterKit.configure({ heading: false, blockquote: false, codeBlock: false, code: false, horizontalRule: false }),
  Underline,
  TextStyle,
  Color,
  Highlight.configure({ multicolor: true }),
  // tanpa rata bawaan: paragraf tanpa style mengikuti aturan bawaan (isi surat rata kiri-kanan, isi sel tabel rata kiri) di CSS dan PDF
  TextAlign.configure({ types: ['paragraph'], alignments: ['left', 'center', 'right', 'justify'], defaultAlignment: null }),
  UkuranFont,
  FormatParagraf,
  TipeDaftar,
  PemisahHalaman,
  TabSurat,
  GambarSurat,
  TempelWord,
  TabelSurat.configure({ resizable: true, cellMinWidth: 40, View: TabelViewSurat }),
  TableRow,
  SelSurat,
  SelJudulSurat,
  Placeholder.configure({ placeholder: 'Tulis isi surat di sini…' }),
  CharacterCount,
];
