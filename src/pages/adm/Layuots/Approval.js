import React from 'react';
import PropTypes from 'prop-types';
import MaterialIcon from '@material/react-material-icon';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import Loader from '../../../layouts/loader/Loader';
import labelLangkah from '../../sppd/labelLangkah';
import '../../sppd/ModalApproval.css';

// status satu langkah: sama dengan Status Pengajuan SPPD
const statusLangkah = (s) => {
  if (s === 'approve') return { kelas: 'ma-selesai', ikon: 'check', teks: 'Disetujui' };
  if (s === 'rejected' || s === 'reject') return { kelas: 'ma-ditolak', ikon: 'close', teks: 'Tidak disetujui' };

  return { kelas: 'ma-menunggu', ikon: 'schedule', teks: 'Menunggu persetujuan' };
};

const Approval = ({ data, toggle, sub }) => {
  const langkah = Array.isArray(data) ? data : null;
  const selesai = (langkah || []).filter((s) => s.status === 'approve').length;
  const ditolak = (langkah || []).some((s) => s.status === 'rejected' || s.status === 'reject');
  const berjalan = ditolak ? null : (langkah || []).find((s) => !s.status);
  const persen = langkah && langkah.length ? Math.round((selesai / langkah.length) * 100) : 0;

  return (
    <>
      <div className="ma-atas">
        <div className="ma-judul-blok">
          <span className="ma-judul">Status Persetujuan</span>
          <span className="ma-sub">{sub}</span>
        </div>
        <button type="button" className="ma-tutup" onClick={toggle} aria-label="Tutup">
          <MaterialIcon icon="close" />
        </button>
      </div>

      {langkah && langkah.length > 0 ? (
        <div className="ma-ringkas">
          <div className="ma-ringkas-teks">
            <strong>
              {selesai} dari {langkah.length} langkah disetujui
            </strong>
            <span className={ditolak ? 'ma-t-ditolak' : berjalan ? 'ma-t-menunggu' : 'ma-t-selesai'}>
              {ditolak ? 'Ada langkah yang tidak disetujui' : berjalan ? `Menunggu: ${labelLangkah(berjalan.type)}` : 'Seluruh persetujuan selesai'}
            </span>
          </div>
          <div className="ma-bar" role="progressbar" aria-valuenow={persen} aria-valuemin={0} aria-valuemax={100}>
            <span className={ditolak ? 'ma-bar-ditolak' : ''} style={{ width: `${persen}%` }} />
          </div>
        </div>
      ) : null}

      <div className="ma-badan">
        {langkah ? (
          langkah.length ? (
            <ol className="ma-alur">
              {langkah.map((s) => {
                const st = statusLangkah(s.status);
                const sekarang = berjalan && berjalan.step === s.step && berjalan.type === s.type;

                return (
                  <li key={`${s.step}-${s.type}`} className={`${st.kelas}${sekarang ? ' ma-sekarang' : ''}`}>
                    <span className="ma-penanda" aria-hidden="true">
                      <MaterialIcon icon={st.ikon} />
                    </span>
                    <div className="ma-kartu">
                      <div className="ma-kartu-atas">
                        <strong className="ma-langkah">{labelLangkah(s.type)}</strong>
                        {s.status === 'approve' ? null : <span className="ma-status">{st.teks}</span>}
                      </div>
                      <div className="ma-orang">{s.first_name}</div>
                      {s.position_name ? <div className="ma-jabatan">{s.position_name}</div> : null}
                      {s.status ? <div className="ma-waktu">{dayjs(s.updated_at).locale('id').format('dddd, DD MMMM YYYY HH:mm')}</div> : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="ma-kosong">
              <MaterialIcon icon="verified" />
              <span>Belum ada langkah persetujuan</span>
            </div>
          )
        ) : (
          <Loader style={{ height: '50px!important' }} />
        )}
      </div>
    </>
  );
};

Approval.propTypes = { data: PropTypes.array, toggle: PropTypes.func, sub: PropTypes.string };
Approval.defaultProps = { data: undefined, toggle: () => {}, sub: '' };

export default Approval;
