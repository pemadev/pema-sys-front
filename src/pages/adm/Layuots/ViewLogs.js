import PropTypes from 'prop-types';
import React, { useMemo, useState } from 'react';
import MaterialIcon from '@material/react-material-icon';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import Loader from '../../../layouts/loader/Loader';
import '../../sppd/ModalLogs.css';

// Riwayat dokumen surat: tampilan yang sama dengan Riwayat Pengajuan SPPD (dikelompokkan per tanggal, urutan bisa dibalik).
// Log dobel (orang, aktivitas, dan waktu sama sampai menit) hanya ditampilkan satu kali.
const ViewLogs = ({ type, data, func1, toggle, sub }) => {
  const [terbaruDulu, setTerbaruDulu] = useState(true);
  const sm = type === 'sm';

  const log = useMemo(() => {
    if (!Array.isArray(data)) return null;
    const lihat = new Set();

    return data
      .map((l, i) => ({ ...l, kid: sm ? `${l.employe_id}-${i}` : l.id, tgl: sm ? l.waktu : l.created_at, oleh: sm ? l.nama : l.first_name, jab: sm ? l.position : l.position_name, urutan: i }))
      .filter((l) => {
        const kunci = `${l.employe_id}|${l.activity}|${dayjs(l.tgl).format('YYYY-MM-DD HH:mm')}`;
        if (lihat.has(kunci)) return false;
        lihat.add(kunci);

        return true;
      });
  }, [data, sm]);

  const kelompok = useMemo(() => {
    const urut = [...(log || [])].sort((a, b) => dayjs(a.tgl).valueOf() - dayjs(b.tgl).valueOf() || a.urutan - b.urutan);
    if (terbaruDulu) urut.reverse();
    const peta = new Map();
    urut.forEach((l) => {
      const kunci = dayjs(l.tgl).format('YYYY-MM-DD');
      if (!peta.has(kunci)) peta.set(kunci, []);
      peta.get(kunci).push(l);
    });

    return Array.from(peta.entries());
  }, [log, terbaruDulu]);

  return (
    <>
      <div className="ml-atas">
        <div className="ml-judul-blok">
          <span className="ml-judul">Riwayat Dokumen</span>
          <span className="ml-sub">{sub}</span>
        </div>
        <button type="button" className="ml-tutup" onClick={toggle} aria-label="Tutup">
          <MaterialIcon icon="close" />
        </button>
      </div>

      {log && log.length > 0 ? (
        <div className="ml-bar">
          <span>{log.length} aktivitas</span>
          <button type="button" className="ml-urut" onClick={() => setTerbaruDulu((v) => !v)}>
            <MaterialIcon icon={terbaruDulu ? 'arrow_downward' : 'arrow_upward'} />
            {terbaruDulu ? 'Terbaru di atas' : 'Terlama di atas'}
          </button>
        </div>
      ) : null}

      <div className="ml-badan">
        {log && log.length ? (
          kelompok.map(([tanggal, daftar]) => (
            <section className="ml-hari" key={tanggal}>
              <h6 className="ml-tanggal">{dayjs(tanggal).locale('id').format('dddd, DD MMMM YYYY')}</h6>
              <ol className="ml-daftar">
                {daftar.map((item) => (
                  <li key={item.kid} className="ml-baris">
                    <span className="ml-jam">{dayjs(item.tgl).format('HH:mm')}</span>
                    <span className="ml-titik" aria-hidden="true" />
                    <div className="ml-isi-baris">
                      <p className="ml-aktivitas">{item.activity}</p>
                      {item?.cc?.length > 0 ? <p className="ml-oleh fst-italic">CC : {item.cc.join(', ')}</p> : null}
                      <span className="ml-oleh">
                        {item.oleh}
                        {item.jab ? <span className="ml-jabatan"> · {item.jab}</span> : null}
                        {sm && item.urutan !== 0 && item.dispo ? (
                          <button type="button" className="ml-urut ms-2" onClick={() => func1(item)}>
                            Lembar Disposisi
                          </button>
                        ) : null}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ))
        ) : log ? (
          <div className="ml-kosong">
            <MaterialIcon icon="history" />
            <span>Belum ada riwayat aktivitas</span>
          </div>
        ) : (
          <Loader style={{ height: '50px!important' }} />
        )}
      </div>
    </>
  );
};

ViewLogs.propTypes = {
  data: PropTypes.array,
  type: PropTypes.string,
  func1: PropTypes.func,
  toggle: PropTypes.func,
  sub: PropTypes.string,
};
ViewLogs.defaultProps = { data: undefined, type: '', func1: () => {}, toggle: () => {}, sub: '' };

export default ViewLogs;
