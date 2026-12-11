import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Button, Input, Label } from 'reactstrap';
import useAxios from '../../hooks/useAxios';
import { alert } from '../../components/atoms/Toast';

// Memilih posisi aset pada denah kantor langsung dari formulir aset.
// value: { id_denah, x, y, catatan } atau null. onChange dipanggil dengan nilai baru (null = tanpa posisi).
// idParent: id aset yang sedang diedit, agar penanda miliknya sendiri tidak ikut tampil sebagai penanda lain.
const PilihPosisiDenah = ({ value, onChange, idParent }) => {
  const api = useAxios();
  const [daftar, setDaftar] = useState([]);
  const [idDenah, setIdDenah] = useState(value?.id_denah || '');
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    api
      .get('dapi/inven/denah')
      .then((res) => {
        const d = res.data.data || [];
        setDaftar(d);
        setIdDenah((lama) => lama || d[0]?.id || '');
      })
      .catch((err) => alert('error', err?.response?.data?.message || err.message));
  }, []);

  useEffect(() => {
    if (!idDenah) return;
    setDetail(null);
    api
      .get(`dapi/inven/denah/${idDenah}`)
      .then((res) => setDetail(res.data.data))
      .catch((err) => alert('error', err?.response?.data?.message || err.message));
  }, [idDenah]);

  const klikPeta = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    onChange({
      id_denah: Number(idDenah),
      x: Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)),
      y: Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100)),
      catatan: value?.catatan || '',
    });
  };

  const penandaLain = (detail?.titik || []).filter((t) => !idParent || t.id_parent !== idParent);
  const tampilPosisi = value && Number(value.id_denah) === Number(idDenah);

  return (
    <div className="aset-panel">
      <Label className="fw-semibold">Posisi pada denah kantor (opsional)</Label>
      {daftar.length === 0 ? (
        <div className="text-muted small">Belum ada denah kantor.</div>
      ) : (
        <>
          <div className="d-flex flex-wrap gap-2 mb-2 align-items-center">
            <Input type="select" className="w-auto" value={idDenah} onChange={(e) => setIdDenah(Number(e.target.value))}>
              {daftar.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nama}
                </option>
              ))}
            </Input>
            {value && (
              <Button size="sm" color="danger" outline onClick={() => onChange(null)}>
                Hapus posisi
              </Button>
            )}
          </div>
          <div className="aset-catatan mb-2">
            {value ? 'Klik denah lagi untuk memindahkan posisi.' : 'Klik pada denah untuk menandai posisi aset. Boleh dikosongkan.'}
          </div>
          {detail?.denah?.gambar ? (
            <div role="presentation" className="aset-peta" style={{ cursor: 'crosshair' }} onClick={klikPeta}>
              <img src={detail.denah.gambar} alt={detail.denah.nama} style={{ width: '100%', display: 'block', userSelect: 'none' }} draggable={false} />
              {penandaLain.map((t) => (
                <span key={t.id_child} className="aset-pin" title={`${t.asset_number} — ${t.name}`} style={{ left: `${t.x}%`, top: `${t.y}%`, background: '#adb5bd', opacity: 0.7, pointerEvents: 'none' }} />
              ))}
              {tampilPosisi && <span className="aset-pin aktif" style={{ left: `${value.x}%`, top: `${value.y}%`, background: '#0d6efd', pointerEvents: 'none' }} />}
            </div>
          ) : (
            <div className="text-muted small">{idDenah ? 'Memuat denah . . .' : ''}</div>
          )}
          {value && (
            <Input className="mt-2" value={value.catatan || ''} maxLength={255} placeholder="Catatan posisi (opsional)" onChange={(e) => onChange({ ...value, catatan: e.target.value })} />
          )}
        </>
      )}
    </div>
  );
};

PilihPosisiDenah.propTypes = {
  value: PropTypes.shape({ id_denah: PropTypes.number, x: PropTypes.number, y: PropTypes.number, catatan: PropTypes.string }),
  onChange: PropTypes.func.isRequired,
  idParent: PropTypes.number,
};
PilihPosisiDenah.defaultProps = { value: null, idParent: null };

export default PilihPosisiDenah;
