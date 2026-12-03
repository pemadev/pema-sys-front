import React, { useEffect } from 'react';
import PropTypes from 'prop-types';
import DataTable from 'react-data-table-component';
import { Input } from 'reactstrap';
import { alert } from '../../components/atoms/Toast';
import PilihTahun from '../../components/atoms/PilihTahun';
import TombolExcel from '../../components/atoms/TombolExcel';
import { daftarTahun, formatTanggal, saringTahun, tahunBerjalan } from '../../utils/tahun';
import { pasKolomRapat } from '../../utils/lebarKolom';
import { setelanTabel } from '../../utils/setelanTabel';
import AksiBaris from './AksiBaris';
import labelJenis from './labelLangkah';
import { barisStatus, NADA } from './ListPengajuan';
import './style.scss';
import './PanelEkstend.css';

// kolom selebar isinya (tanpa melar mengisi ruang kosong); hanya kolom teks panjang yang menampung sisa ruang, sama dengan tabel pengajuan
const KOLOM_LUWES = ['Pelaksana', 'Tujuan SPPD'];

const ListApproved = ({
  approved,
  toggleDetail,
  toggleApproval,
  toggleLog,
  value,
  toggleDoc,
  toggleRe,
}) => {
  const [search, setSearch] = React.useState('');
  const [listP, setListP] = React.useState([]);
  // filter tahun (kanan atas): tahun berjalan, tahun lain, atau semua
  const [tahun, setTahun] = React.useState(tahunBerjalan());
  const kolomTanggal = ['approved_at', 'created_at'];
  const opsiTahun = daftarTahun();

  useEffect(() => {
    setListP(saringTahun(approved, tahun, kolomTanggal));
  }, [approved, value, tahun]);

  useEffect(() => {
    const result = saringTahun(approved, tahun, kolomTanggal)?.filter((p) =>
      p.nama.toLocaleLowerCase().match(search.toLocaleLowerCase()),
    );
    setListP(result);
    console.log(search);
  }, [search, tahun]);

  // realisasi sudah diverifikasi: aksi Realisasi tidak ditampilkan lagi
  const bisaRealisasi = (row) => value === '1' && row.realisasi_status !== 'verified';
  // semua aksi baris masuk ke satu menu Action
  const aksiBaris = (row) => {
    const a = [
      { label: 'Detail', ikon: 'info', warna: 'dark', jalan: () => toggleDetail(row) },
      { label: 'Approval', ikon: 'verified', warna: 'success', jalan: () => toggleApproval(row) },
      { label: 'Logs', ikon: 'history', warna: 'primary', jalan: () => toggleLog(row) },
      { label: 'Docs', ikon: 'description', warna: 'warning', jalan: () => toggleDoc(row) },
    ];
    if (bisaRealisasi(row)) {
      a.push({
        label: row.realisasi_status ? 'Edit Realisasi' : 'Realisasi',
        ikon: row.realisasi_status ? 'edit_note' : 'assignment_turned_in',
        warna: 'warning',
        jalan: () => (row.current_status === 'signed' ? toggleRe(row) : alert('error', 'Realisasi hanya bisa dilakukan pada status approved')),
      });
    }

    return a;
  };
  const columns = [
    {
      name: 'Actions',
      width: '130px',
      selector: (row) => <AksiBaris aksi={aksiBaris(row)} semuaDiMenu />,
    },
    {
      name: 'Nomor ST',
      ukur: (row) => `${row.nomor_sppd || ''}
${barisStatus(row).map(([n, v]) => `${n}: ${v}`).join(String.fromCharCode(10))}`,
      selector: (row) => (
        <div className="sel-tumpuk">
          <span className="sel-utama">{row.nomor_sppd}</span>
          <span className="sel-status">
            {barisStatus(row).map(([nama, nilai, nada]) => (
              <span className="sel-st-baris" key={nama}>
                <span className="sel-st-nama">{nama}</span>
                <span className={`sel-st-nilai ${NADA[nada]}`}>{nilai}</span>
              </span>
            ))}
          </span>
        </div>
      ),
    },
    {
      name: 'Pelaksana',
      ukur: (row) => `${row.nama || ''}
${row.jabatan || ''}`,
      selector: (row) => (
        <div className="sel-tumpuk">
          <span className="sel-utama">{row.nama}</span>
          <span className="sel-kecil">{row.jabatan}</span>
        </div>
      ),
    },
    {
      name: 'Tujuan SPPD',
      ukur: (row) => (row.tujuan_daftar || []).map((t) => `${t.nama}${String.fromCharCode(10)}00 Mmm 0000 00:00 - 00 Mmm 0000 00:00`).join(String.fromCharCode(10)),
      selector: (row) =>
        (row.tujuan_daftar || []).length ? (
          <div className="sel-tumpuk">
            {row.tujuan_daftar.map((t) => (
              <div className="sel-tujuan" key={`${t.nama}-${t.berangkat}`}>
                <span className="sel-utama">{t.nama}</span>
                <span className="sel-kecil">
                  {formatTanggal(t.berangkat, 'DD MMM YYYY HH:mm')} - {formatTanggal(t.tiba, 'DD MMM YYYY HH:mm')}
                </span>
              </div>
            ))}
          </div>
        ) : (
          '-'
        ),
    },
    {
      name: 'Diajukan oleh',
      ukur: (row) => `${row.first_name || ''}
${formatTanggal(row.created_at, 'DD MMM YYYY HH:mm')}`,
      selector: (row) => (
        <div className="sel-tumpuk">
          <span className="sel-utama">{row.first_name}</span>
          <span className="sel-kecil">{formatTanggal(row.created_at, 'DD MMM YYYY HH:mm')}</span>
        </div>
      ),
    },
    {
      name: 'Persetujuan',
      ukur: (row) => `${labelJenis(row.type)}${String.fromCharCode(10)}${formatTanggal(row.approved_at || row.created_at, 'DD MMM YYYY HH:mm')}`,
      selector: (row) => (
        <div className="sel-tumpuk">
          <span className="sel-utama">{labelJenis(row.type)}</span>
          <span className="sel-kecil">{formatTanggal(row.approved_at || row.created_at, 'DD MMM YYYY HH:mm')}</span>
        </div>
      ),
    },
  ];

  return (
    <>
      <DataTable
        keyField="id_unique"
        columns={pasKolomRapat(columns, listP, KOLOM_LUWES)}
        data={listP}
        {...setelanTabel}
        pointerOnHover={false}
        subHeaderComponent={
          <div className="baris-filter baris-filter-judul">
            <h5 className="mb-0">Pengajuan yang Telah Saya Setujui</h5>
            <div className="baris-filter">
              <Input
                type="text"
                value={search}
                placeholder="search . . . . "
                className="kolom-cari"
                onChange={(e) => setSearch(e.target.value)}
              />
              <PilihTahun tahun={tahun} onChange={setTahun} daftar={opsiTahun} />
            <TombolExcel kolom={columns} data={listP} namaFile={`SPPD Disetujui ${tahun === 'semua' ? 'Semua Tahun' : tahun}`} />
            </div>
          </div>
        }
      />
    </>
  );
};
ListApproved.propTypes = {
  approved: PropTypes.array,
  toggleDetail: PropTypes.func,
  toggleApproval: PropTypes.func,
  toggleLog: PropTypes.func,
  value: PropTypes.string,
  toggleDoc: PropTypes.func,
  toggleRe: PropTypes.func,
};
export default ListApproved;
