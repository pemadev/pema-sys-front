import React, { useCallback, useEffect, useRef, useState } from 'react';
import MaterialIcon from '@material/react-material-icon';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import useAxios from '../../hooks/useAxios';
import renderMarkdown from './renderMarkdown';
import ProsesAi from './ProsesAi';
import { JENIS_TERIMA, MAKS_LAMPIRAN, bacaLampiran, susunRiwayat, ukuranTeks } from './lampiran';
import { NAMA_AGEN, SEBUTAN_AGEN } from './namaAgen';
import IkonAlischa from './IkonAlischa';
import './AgenAi.scss';

// pemisah antara isi jawaban dan status akhir (JSON) pada aliran teks dari server
const PENANDA = '\u001E';

const SARAN = [
  'Ringkas dokumen yang saya lampirkan',
  'Buatkan draf surat dinas yang formal',
  'Bacakan teks dari gambar ini',
  'Buatkan ilustrasi atau logo sederhana (SVG)',
  'Bantu saya membuat rumus Excel',
  'Buatkan surat dinas dalam format Word',
  'Ubah lampiran ini menjadi Excel',
];

// angka ringkas: 85.300 menjadi "85 rb", 1.200.000 menjadi "1,2 jt"
const ringkas = (n) => {
  const v = Number(n) || 0;
  if (v >= 1000000) return `${(v / 1000000).toFixed(1).replace('.', ',').replace(',0', '')} jt`;
  if (v >= 1000) return `${Math.round(v / 1000)} rb`;

  return String(v);
};

// sisa waktu sampai reset (pukul 00.00) dalam kata
const lamaReset = (menit) => {
  const m = Math.max(1, Number(menit) || 1);

  return m >= 60 ? `${Math.floor(m / 60)} jam ${m % 60} menit` : `${m} menit`;
};

let urutan = 0;
const idBaru = () => {
  urutan += 1;

  return `p${Date.now()}-${urutan}`;
};

// pecah teks aliran menjadi isi jawaban dan status akhir (bila sudah datang)
const uraiAliran = (mentah) => {
  const posisi = mentah.indexOf(PENANDA);
  if (posisi < 0) return { isi: mentah, status: null };
  let status = null;
  try {
    status = JSON.parse(mentah.slice(posisi + 1));
  } catch (e) {
    status = null;
  }

  return { isi: mentah.slice(0, posisi), status };
};

// Agen AI (Claude): tombol melayang di atas tombol pesan; panel obrolan dengan unggah dokumen dan gambar, jawaban dialirkan saat ditulis
const AgenAi = () => {
  const api = useAxios();
  const [buka, setBuka] = useState(false);
  const [penuh, setPenuh] = useState(false); // panel dibuka layar penuh
  const [percakapanId, setPercakapanId] = useState(null); // id percakapan di riwayat server (diterima dari status akhir jawaban)
  const [pesan, setPesan] = useState([]); // { id, role, text, attachments, status? }
  const [teks, setTeks] = useState('');
  const [lampiran, setLampiran] = useState([]);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState('');
  const [lihatRiwayat, setLihatRiwayat] = useState(false); // daftar percakapan saya menggantikan area pesan
  const [riwayatSaya, setRiwayatSaya] = useState({ memuat: false, daftar: [], halaman: 1, terakhir: 1, galat: '' });
  const [seret, setSeret] = useState(false);
  const [kuota, setKuota] = useState(null); // batas dan pemakaian harian saya (direset pukul 00.00)
  const batalRef = useRef(null);
  const daftarRef = useRef(null);
  const inputRef = useRef(null);
  const berkasRef = useRef(null);

  // kuota harian dimuat setiap panel dibuka
  useEffect(() => {
    if (!buka) return;
    api
      .get('dapi/ai/kuota')
      .then((res) => setKuota(res.data?.data || null))
      .catch(() => {});
  }, [buka, api]);

  // gulir ke pesan terbaru saat ada isi baru
  useEffect(() => {
    if (daftarRef.current) daftarRef.current.scrollTop = daftarRef.current.scrollHeight;
  }, [pesan, buka]);

  useEffect(() => {
    if (buka && inputRef.current) inputRef.current.focus();
  }, [buka, penuh]);

  // Esc keluar dari layar penuh; saat layar penuh, halaman di belakang tidak ikut menggulir
  useEffect(() => {
    if (!buka || !penuh) return undefined;
    const esc = (e) => {
      if (e.key === 'Escape') setPenuh(false);
    };
    document.addEventListener('keydown', esc);
    const lama = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', esc);
      document.body.style.overflow = lama;
    };
  }, [buka, penuh]);

  const tambahBerkas = useCallback(async (daftarBerkas) => {
    setGalat('');
    const hasil = [];
    const gagal = [];
    const bacaan = await Promise.allSettled(Array.from(daftarBerkas).map((b) => bacaLampiran(b)));
    bacaan.forEach((r) => {
      if (r.status === 'fulfilled') hasil.push(r.value);
      else gagal.push(r.reason?.message || 'Berkas tidak dapat dibaca.');
    });
    setLampiran((lama) => {
      const gabung = [...lama, ...hasil];
      if (gabung.length > MAKS_LAMPIRAN) gagal.push(`Maksimal ${MAKS_LAMPIRAN} lampiran per pesan.`);

      return gabung.slice(0, MAKS_LAMPIRAN);
    });
    if (gagal.length) setGalat(gagal[0]);
  }, []);

  const tempel = (e) => {
    const gambar = Array.from(e.clipboardData?.files || []).filter((f) => f.type.startsWith('image/'));
    if (gambar.length) {
      e.preventDefault();
      tambahBerkas(gambar);
    }
  };

  const kirim = async (isiTeks) => {
    const isi = (isiTeks ?? teks).trim();
    if ((!isi && lampiran.length === 0) || sibuk) return;
    if (kuota?.habis) {
      setGalat(`Batas pemakaian harian sudah tercapai. Dapat dipakai lagi pukul 00.00 (sekitar ${lamaReset(kuota.reset_dalam_menit)} lagi).`);

      return;
    }
    setGalat('');
    setLihatRiwayat(false);
    const pengguna = { id: idBaru(), role: 'user', text: isi, attachments: lampiran };
    const balasan = { id: idBaru(), role: 'assistant', text: '', attachments: [], status: null, menulis: true, mulai: Date.now(), namaLampiran: lampiran.map((l) => l.name) };
    const riwayat = [...pesan.filter((p) => !p.galat), pengguna];
    setPesan([...pesan, pengguna, balasan]);
    setTeks('');
    setLampiran([]);
    setSibuk(true);
    const batal = new AbortController();
    batalRef.current = batal;

    const perbarui = (isiBalasan, status, menulis) =>
      setPesan((lama) => lama.map((p) => (p.id === balasan.id ? { ...p, text: isiBalasan, status, menulis } : p)));

    try {
      const res = await api.post(
        'dapi/ai/chat',
        { messages: susunRiwayat(riwayat), percakapan_id: percakapanId },
        {
          responseType: 'text',
          transformResponse: [(d) => d],
          signal: batal.signal,
          timeout: 0,
          onDownloadProgress: (e) => {
            const mentah = e?.event?.target?.responseText;
            if (typeof mentah === 'string') {
              const { isi: sebagian } = uraiAliran(mentah);
              perbarui(sebagian, null, true);
            }
          },
        },
      );
      const akhir = uraiAliran(String(res.data ?? ''));
      if (akhir.status?.percakapan_id) setPercakapanId(akhir.status.percakapan_id);
      if (akhir.status?.kuota) setKuota(akhir.status.kuota);
      perbarui(akhir.isi, akhir.status && akhir.status.status !== 'ok' ? akhir.status : null, false);
    } catch (e) {
      if (e?.code === 'ERR_CANCELED') {
        setPesan((lama) => lama.map((p) => (p.id === balasan.id ? { ...p, menulis: false, status: { status: 'dihentikan', pesan: 'Dihentikan.' } } : p)));
      } else {
        let alasan = 'Agen AI tidak dapat dihubungi. Coba lagi.';
        const badan = e?.response?.data;
        try {
          const j = typeof badan === 'string' ? JSON.parse(badan) : badan;
          alasan = j?.message || Object.values(j?.errors || {})[0]?.[0] || alasan;
          if (j?.kuota) setKuota(j.kuota);
        } catch (er) {
          // badan bukan JSON: pakai pesan bawaan
        }
        setPesan((lama) => lama.filter((p) => p.id !== balasan.id));
        setGalat(alasan);
      }
    } finally {
      setSibuk(false);
      batalRef.current = null;
    }
  };

  const henti = () => batalRef.current && batalRef.current.abort();
  const baru = () => {
    if (sibuk) henti();
    setLihatRiwayat(false);
    setPesan([]);
    setLampiran([]);
    setTeks('');
    setGalat('');
    setPercakapanId(null);
  };

  // riwayat percakapan milik sendiri: daftar, lalu buka satu percakapan untuk dilanjutkan
  const muatRiwayat = useCallback(
    async (halaman = 1) => {
      setRiwayatSaya((r) => ({ ...r, memuat: true, galat: '' }));
      try {
        const res = await api.get('dapi/ai/riwayat-saya', { params: { page: halaman } });
        const d = res.data?.data || {};
        setRiwayatSaya((r) => ({ memuat: false, daftar: halaman > 1 ? [...r.daftar, ...(d.percakapan || [])] : d.percakapan || [], halaman: d.halaman || 1, terakhir: d.terakhir || 1, galat: '' }));
      } catch (e) {
        setRiwayatSaya((r) => ({ ...r, memuat: false, galat: e?.response?.data?.message || 'Riwayat tidak dapat dimuat.' }));
      }
    },
    [api],
  );

  const bukaRiwayat = () => {
    if (lihatRiwayat) {
      setLihatRiwayat(false);

      return;
    }
    setLihatRiwayat(true);
    muatRiwayat(1);
  };

  const lanjutkan = async (id) => {
    if (sibuk) henti();
    setGalat('');
    try {
      const res = await api.get(`dapi/ai/riwayat-saya/${id}`);
      const daftarPesan = (res.data?.data?.pesan || []).filter((m) => m.peran === 'user' || String(m.isi || '').trim() !== '');
      setPesan(
        daftarPesan.map((m) => ({
          id: idBaru(),
          role: m.peran === 'user' ? 'user' : 'assistant',
          text: m.isi || '',
          // isi lampiran lama tidak disimpan; hanya namanya yang ditampilkan
          attachments: (m.lampiran || []).map((l) => ({ id: idBaru(), name: l.nama, ukuran: l.ukuran, tanpaIsi: true })),
          status: m.peran !== 'user' && m.status && m.status !== 'ok' ? { status: m.status, pesan: m.status === 'terpotong' ? 'Jawaban terpotong.' : 'Jawaban tidak lengkap.' } : null,
          menulis: false,
        })),
      );
      setPercakapanId(id);
      setLampiran([]);
      setTeks('');
      setLihatRiwayat(false);
    } catch (e) {
      setGalat(e?.response?.data?.message || 'Percakapan tidak dapat dibuka.');
    }
  };

  const tekanKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      kirim();
    }
  };

  const lepas = (e) => {
    e.preventDefault();
    setSeret(false);
    if (e.dataTransfer?.files?.length) tambahBerkas(e.dataTransfer.files);
  };

  const salin = (isi) => {
    if (navigator.clipboard) navigator.clipboard.writeText(isi).catch(() => {});
  };

  return (
    <div className="agen-ai">
      {buka ? (
        <div
          className={`agen-ai__panel${seret ? ' seret' : ''}${penuh ? ' penuh' : ''}`}
          role="dialog"
          aria-label={NAMA_AGEN}
          onDragOver={(e) => {
            e.preventDefault();
            setSeret(true);
          }}
          onDragLeave={() => setSeret(false)}
          onDrop={lepas}
        >
          <div className="agen-ai__kepala">
            <div className="agen-ai__judul">
              <IkonAlischa className="agen-ai__bot" />
              <span>
                {NAMA_AGEN}
                <small>{SEBUTAN_AGEN}</small>
              </span>
            </div>
            <div className="agen-ai__aksi">
              <button type="button" onClick={bukaRiwayat} title="Riwayat percakapan" aria-label="Riwayat percakapan" aria-pressed={lihatRiwayat}>
                <MaterialIcon icon="history" />
              </button>
              <button type="button" onClick={baru} title="Percakapan baru" aria-label="Percakapan baru">
                <MaterialIcon icon="add_comment" />
              </button>
              <button type="button" onClick={() => setPenuh((v) => !v)} title={penuh ? 'Perkecil' : 'Layar penuh'} aria-label={penuh ? 'Perkecil' : 'Layar penuh'} aria-pressed={penuh}>
                <MaterialIcon icon={penuh ? 'fullscreen_exit' : 'fullscreen'} />
              </button>
              <button type="button" onClick={() => setBuka(false)} title="Tutup" aria-label="Tutup">
                <MaterialIcon icon="close" />
              </button>
            </div>
          </div>

          {lihatRiwayat ? (
            <div className="agen-ai__riwayat">
              <div className="agen-ai__riwayat-kepala">
                <strong>Riwayat percakapan saya</strong>
                <button type="button" onClick={baru}>
                  <MaterialIcon icon="add" /> Baru
                </button>
              </div>
              {riwayatSaya.galat ? <div className="agen-ai__riwayat-info">{riwayatSaya.galat}</div> : null}
              {!riwayatSaya.memuat && !riwayatSaya.galat && riwayatSaya.daftar.length === 0 ? <div className="agen-ai__riwayat-info">Belum ada percakapan.</div> : null}
              <ul>
                {riwayatSaya.daftar.map((r) => (
                  <li key={r.id}>
                    <button type="button" className={r.id === percakapanId ? 'aktif' : ''} onClick={() => lanjutkan(r.id)}>
                      <span className="agen-ai__riwayat-judul">{r.judul || 'Percakapan'}</span>
                      <small>
                        {dayjs(r.updated_at).locale('id').format('DD MMM YYYY HH:mm')} · {r.jumlah_pesan} pesan
                      </small>
                    </button>
                  </li>
                ))}
              </ul>
              {riwayatSaya.memuat ? <div className="agen-ai__riwayat-info">Memuat…</div> : null}
              {!riwayatSaya.memuat && riwayatSaya.halaman < riwayatSaya.terakhir ? (
                <button type="button" className="agen-ai__riwayat-lagi" onClick={() => muatRiwayat(riwayatSaya.halaman + 1)}>
                  Tampilkan lebih banyak
                </button>
              ) : null}
            </div>
          ) : null}

          {kuota ? (
            <div className={`agen-ai__kuota${kuota.habis ? ' habis' : ''}`} title="Batas pemakaian Alischa per karyawan, direset setiap pukul 00.00">
              <div className="agen-ai__kuota-teks">
                <span>
                  Hari ini: <strong>{kuota.pesan}</strong>
                  {kuota.batas_pesan > 0 ? ` / ${kuota.batas_pesan}` : ''} pesan · <strong>{ringkas(kuota.token)}</strong>
                  {kuota.batas_token > 0 ? ` / ${ringkas(kuota.batas_token)}` : ''} token
                </span>
                <span>{kuota.habis ? `Habis, pulih ${lamaReset(kuota.reset_dalam_menit)} lagi` : `Reset pukul 00.00 (${lamaReset(kuota.reset_dalam_menit)} lagi)`}</span>
              </div>
              {kuota.batas_pesan > 0 || kuota.batas_token > 0 ? (
                <div className="agen-ai__kuota-bar" role="progressbar" aria-label="Pemakaian harian" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100, Math.max(kuota.batas_pesan > 0 ? (kuota.pesan / kuota.batas_pesan) * 100 : 0, kuota.batas_token > 0 ? (kuota.token / kuota.batas_token) * 100 : 0)))}>
                  <span style={{ width: `${Math.min(100, Math.max(kuota.batas_pesan > 0 ? (kuota.pesan / kuota.batas_pesan) * 100 : 0, kuota.batas_token > 0 ? (kuota.token / kuota.batas_token) * 100 : 0))}%` }} />
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="agen-ai__daftar" ref={daftarRef} hidden={lihatRiwayat}>
            {pesan.length === 0 ? (
              <div className="agen-ai__kosong">
                <MaterialIcon icon="auto_awesome" />
                <strong>Halo, saya {NAMA_AGEN}. Ada yang bisa dibantu?</strong>
                <span>Tanya apa saja, lampirkan dokumen (PDF, Word, Excel, teks) atau gambar untuk dianalisis, atau minta dibuatkan dan dikonversi menjadi Word, PDF, atau Excel.</span>
                <div className="agen-ai__saran">
                  {SARAN.map((s) => (
                    <button key={s} type="button" onClick={() => setTeks(s)}>
                      {s}
                    </button>
                  ))}
                </div>
                <small>{NAMA_AGEN} dapat membaca gambar dan membuat gambar vektor (SVG, bisa diunduh sebagai SVG atau PNG), tetapi tidak membuat foto atau mengedit piksel gambar. Jangan mengirim data rahasia yang tidak perlu.</small>
              </div>
            ) : (
              pesan.map((p) => (
                <div key={p.id} className={`agen-ai__pesan ${p.role}`}>
                  {p.role === 'user' ? (
                    <>
                      {p.attachments.length ? (
                        <div className="agen-ai__lampiran-pesan">
                          {p.attachments.map((l) =>
                            l.previewUrl ? <img key={l.id} src={l.previewUrl} alt={l.name} title={l.name} /> : (
                              <span key={l.id} className="agen-ai__berkas">
                                <MaterialIcon icon="description" />
                                {l.name}
                              </span>
                            ),
                          )}
                        </div>
                      ) : null}
                      {p.text ? <div className="agen-ai__teks">{p.text}</div> : null}
                    </>
                  ) : (
                    <>
                      <div className="agen-ai__md">
                        {p.text ? renderMarkdown(p.text) : null}
                      </div>
                      {p.menulis ? <ProsesAi mulai={p.mulai || Date.now()} namaLampiran={p.namaLampiran} teks={p.text} /> : null}
                      {p.status ? <div className={`agen-ai__status ${p.status.status}`}>{p.status.pesan}</div> : null}
                      {!p.menulis && p.text ? (
                        <button type="button" className="agen-ai__salin" onClick={() => salin(p.text)} title="Salin jawaban" aria-label="Salin jawaban">
                          <MaterialIcon icon="content_copy" />
                        </button>
                      ) : null}
                    </>
                  )}
                </div>
              ))
            )}
          </div>

          {galat ? (
            <div className="agen-ai__galat" role="alert">
              <MaterialIcon icon="error_outline" />
              <span>{galat}</span>
              <button type="button" onClick={() => setGalat('')} aria-label="Tutup pesan">
                <MaterialIcon icon="close" />
              </button>
            </div>
          ) : null}

          <div className="agen-ai__penulis">
            {lampiran.length ? (
              <div className="agen-ai__chip-daftar">
                {lampiran.map((l) => (
                  <span key={l.id} className="agen-ai__chip" title={l.name}>
                    {l.previewUrl ? <img src={l.previewUrl} alt="" /> : <MaterialIcon icon="description" />}
                    <span className="agen-ai__chip-nama">{l.name}</span>
                    <small>{ukuranTeks(l.ukuran || 0)}</small>
                    <button type="button" onClick={() => setLampiran((lama) => lama.filter((x) => x.id !== l.id))} aria-label={`Hapus ${l.name}`}>
                      <MaterialIcon icon="close" />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
            <div className="agen-ai__baris">
              <input ref={berkasRef} type="file" hidden multiple accept={JENIS_TERIMA} onChange={(e) => { tambahBerkas(e.target.files); e.target.value = ''; }} />
              <button type="button" className="agen-ai__ikon" onClick={() => berkasRef.current && berkasRef.current.click()} disabled={sibuk} title="Lampirkan dokumen atau gambar" aria-label="Lampirkan berkas">
                <MaterialIcon icon="attach_file" />
              </button>
              <textarea
                ref={inputRef}
                rows={1}
                value={teks}
                placeholder="Tulis pesan…"
                aria-label="Pesan"
                onChange={(e) => setTeks(e.target.value)}
                onKeyDown={tekanKey}
                onPaste={tempel}
              />
              {sibuk ? (
                <button type="button" className="agen-ai__kirim henti" onClick={henti} title="Hentikan" aria-label="Hentikan">
                  <MaterialIcon icon="stop" />
                </button>
              ) : (
                <button type="button" className="agen-ai__kirim" onClick={() => kirim()} disabled={(!teks.trim() && lampiran.length === 0) || !!kuota?.habis} title={kuota?.habis ? 'Batas harian tercapai' : 'Kirim'} aria-label="Kirim">
                  <MaterialIcon icon="send" />
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <button type="button" className={`agen-ai__tombol${buka ? ' terbuka' : ''}`} onClick={() => setBuka((b) => !b)} aria-label={`Buka ${NAMA_AGEN}`} aria-expanded={buka} title={`${NAMA_AGEN} - ${SEBUTAN_AGEN}`}>
        {buka ? (
          <MaterialIcon icon="close" />
        ) : (
          <IkonAlischa className="agen-ai__bot" />
        )}
      </button>
    </div>
  );
};

export default AgenAi;
