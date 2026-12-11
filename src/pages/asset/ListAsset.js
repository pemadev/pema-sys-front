import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import './Asset.scss';
import DataTable from 'react-data-table-component';
import {
  Badge,
  Button,
  Input,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  FormGroup,
  Label,
} from 'reactstrap';
import Select from 'react-select';
import MaterialIcon from '@material/react-material-icon';
import { PDFDownloadLink } from '@react-pdf/renderer';
import { useQuery } from '@tanstack/react-query';
import XLSX from 'xlsx';
import { alert } from '../../components/atoms/Toast';
import PrintNumber, { UKURAN_LABEL } from './PrintNumber';
import { WARNA_STATUS, LABEL_STATUS } from './statusAsset';
import DokumenSerah, { DOK_KOSONG, bedaBanyak, dokumenKurang, idDariResponsible, muatanDokumen } from './DokumenSerah';
import useAxios from '../../hooks/useAxios';
import { onAvatarError } from '../../utils/defaultAvatar';

const ListAsset = ({ listAsset, loading, refetch, aksiUtama }) => {
  const [selectedAsset, setSelectedAsset] = useState([]);
  const [clearSelection, setClearSelection] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [alasanHapus, setAlasanHapus] = useState('');
  const [search, setSearch] = useState('');
  const [fJenis, setFJenis] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fTahun, setFTahun] = useState('');
  const [fPemegang, setFPemegang] = useState('');
  const [filter, setFilter] = useState([]);
  const [massal, setMassal] = useState(false);
  const [mPemegang, setMPemegang] = useState([]);
  const [dokMassal, setDokMassal] = useState(DOK_KOSONG);
  const [mLokasi, setMLokasi] = useState('');
  const [mTipe, setMTipe] = useState('');
  const [mTurunan, setMTurunan] = useState(true);
  const [menyimpan, setMenyimpan] = useState(false);
  const api = useAxios();

  const HCIS_URL = process.env.REACT_APP_HCIS_BE;

  const navigate = useNavigate();
  const [acet, setAcet] = useState([]);
  const [ukuranLabel, setUkuranLabel] = useState('sedang');
  const [modalCetak, setModalCetak] = useState(false);

  const karyawan = useQuery({
    queryKey: ['assigne', 1],
    enabled: massal,
    queryFn: () => api.get(`api/employe/assignment-list?search=all`).then((res) => res.data.data),
  });

  const jenisAda = useMemo(() => {
    const m = new Map();
    (listAsset || []).forEach((a) => m.set(a.type, a.type_name || a.type));
    return [...m.entries()];
  }, [listAsset]);
  const tahunAda = useMemo(
    () => [...new Set((listAsset || []).map((a) => String(a.acquisition || '').slice(0, 4)).filter(Boolean))].sort().reverse(),
    [listAsset],
  );

  // Cari berdasarkan nama, nomor asset (induk/turunan) atau lokasi, lalu saring jenis, status, tahun, dan pemegang
  useEffect(() => {
    const q = search.trim().toLowerCase();
    const p = fPemegang.trim().toLowerCase();
    setFilter(
      (listAsset || []).filter(
        (item) =>
          (!q ||
            item.name?.toLowerCase().includes(q) ||
            item.asset_number?.toLowerCase().includes(q) ||
            item.location?.toLowerCase().includes(q) ||
            item.child?.some((c) => c.asset_number?.toLowerCase().includes(q))) &&
          (!fJenis || item.type === fJenis) &&
          (!fStatus || (item.status || 'baik') === fStatus) &&
          (!fTahun || String(item.acquisition || '').startsWith(fTahun)) &&
          (!p || item.responsible_list?.some((m) => m?.first_name?.toLowerCase().includes(p))),
      ),
    );
  }, [search, fJenis, fStatus, fTahun, fPemegang, listAsset]);

  const handleChange = ({ selectedRows }) => {
    setSelectedAsset(selectedRows);
    const asetprint = [];
    for (let i = 0; i < selectedRows?.length; i++) {
      for (let j = 0; j < selectedRows[i].child?.length; j++) {
        asetprint.push({
          name: selectedRows[i].name,
          number: selectedRows[i].child[j].asset_number,
          id: selectedRows[i].child[j].id,
        });
      }
    }
    setAcet(asetprint);
  };

  const resetPilihan = () => {
    setSelectedAsset([]);
    setAcet([]);
    setClearSelection(!clearSelection);
  };

  const askDelete = () => {
    if (!selectedAsset.length) {
      alert('error', 'Pilih asset yang akan dihapus');
      return;
    }
    setAlasanHapus('');
    setConfirmDelete(true);
  };

  const deleteAsset = async () => {
    if (alasanHapus.trim().length < 3) {
      alert('error', 'Isi alasan penghapusan');
      return;
    }
    setConfirmDelete(false);
    await api
      .post(`dapi/inven/delete`, { data: selectedAsset.map((a) => ({ id: a.id })), alasan: alasanHapus.trim() })
      .then((res) => {
        if (res?.data?.success) {
          alert('success', `${res?.data?.message}`);
          refetch();
          resetPilihan();
        } else {
          alert('error', `${res?.data?.message}`);
        }
      })
      .catch((err) => {
        alert('error', err?.response?.data?.message || err.message);
      });
  };

  const bukaCetak = () => {
    if (!acet.length) {
      alert('error', 'Pilih aset yang akan dicetak labelnya');
      return;
    }
    setModalCetak(true);
  };

  const bukaMassal = () => {
    if (!selectedAsset.length) {
      alert('error', 'Pilih asset yang akan diubah');
      return;
    }
    setMPemegang([]);
    setDokMassal(DOK_KOSONG);
    setMLokasi('');
    setMTipe('');
    setMTurunan(true);
    setMassal(true);
  };

  // perbedaan penanggung jawab lama (tiap aset terpilih) terhadap yang baru; kosong = tidak diubah
  const bedaMassalHitung = () =>
    mPemegang.length
      ? bedaBanyak(
          selectedAsset.map((a) => idDariResponsible(a.responsible)),
          mPemegang.map((m) => m.value),
        )
      : { hapus: false, tambah: false };

  // pemegang lama gabungan semua aset terpilih (untuk nama pihak pada format dokumen serah kembali)
  const lamaMassal = (() => {
    const peta = {};
    selectedAsset.forEach((a) =>
      (a.responsible_list || []).forEach((r) => {
        if (r) peta[r.employe_id] = r.first_name;
      }),
    );

    return Object.entries(peta).map(([value, label]) => ({ value, label }));
  })();

  const simpanMassal = async () => {
    if (!mPemegang.length && !mLokasi.trim() && !mTipe) {
      alert('error', 'Isi penanggung jawab, tipe lokasi, atau lokasi baru');
      return;
    }
    const bedaMassal = bedaMassalHitung();
    const kurang = dokumenKurang(bedaMassal, dokMassal);
    if (kurang) {
      alert('error', kurang);
      return;
    }
    setMenyimpan(true);
    await api
      .post('dapi/inven/bulk-update', {
        ...muatanDokumen(bedaMassal, dokMassal),
        ids: selectedAsset.map((a) => a.id),
        responsible: mPemegang.map((m) => `//${m.value}//`).join(','),
        location: mTipe === 'orang' ? '' : mLokasi.trim(),
        lokasi_tipe: mTipe || null,
        sertakan_turunan: mTurunan,
      })
      .then((res) => {
        alert(res.data.success ? 'success' : 'error', res.data.message);
        if (res.data.success) {
          setMassal(false);
          refetch();
          resetPilihan();
        }
      })
      .catch((err) => alert('error', err?.response?.data?.message || err.message))
      .finally(() => setMenyimpan(false));
  };

  const go = (r) => {
    navigate(`${r.id}`);
  };

  const exportToXLS = () => {
    // Ekspor semua data asset sesuai filter yang aktif, bukan hanya yang di halaman
    const exportData = filter.map((row) => ({
      'Asset Number': row.asset_number,
      'Asset Name': row.name,
      type: row.type,
      Status: LABEL_STATUS[row.status || 'baik'],
      'Ada Turunan': row.has_child ? 'Ya' : 'Tidak',
      Amount: row.amount,
      Child: row.child?.map((m) => m?.asset_number).join(', '),
      Responsible: row.responsible_list?.map((m) => m?.first_name).join(', '),
      Location: row.location,
      'Harga Beli': row.price,
      vendor: row.vendor,
    }));
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Assets');
    XLSX.writeFile(workbook, `SysPEMA-Assets-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const columns = [
    {
      name: 'Nomor Aset',
      selector: (row) => row.asset_number,
      minWidth: '190px',
    },
    {
      name: 'Nama Aset',
      selector: (row) => row.name,
      minWidth: '200px',
      grow: 2,
      wrap: true,
    },
    {
      name: 'Jumlah',
      selector: (row) => (row.has_child ? `${row.amount} unit` : '1 unit'),
      minWidth: '90px',
    },
    {
      name: 'Status',
      selector: (row) => (
        <Badge color={WARNA_STATUS[row.status || 'baik'] || 'secondary'}>{LABEL_STATUS[row.status || 'baik']}</Badge>
      ),
    },
    {
      name: 'Penanggung Jawab',
      minWidth: '140px',
      selector: (row) => (
        <div className="member">
          {row.responsible_list?.map((m, r) =>
            r < 3 ? (
              <img
                key={m?.employe_id}
                src={`${HCIS_URL}employee/file?f=photo-profil&id=${m?.employe_id}`}
                className="rounded-circle"
                alt="avatar"
                width="35"
                height="35"
                onError={onAvatarError}
              />
            ) : (
              <img
                key={m?.employe_id}
                src={`${HCIS_URL}employee/file?f=photo-profil&id=${m?.employe_id}`}
                className="rounded-circle img-pluss"
                alt="avatar"
                width="20"
                height="20"
                onError={onAvatarError}
              />
            ),
          )}
        </div>
      ),
    },
    {
      name: 'Aksi',
      minWidth: '120px',
      selector: (row) => (
        <Button color="primary" outline onClick={() => go(row)} size="sm">
          Lihat Detail
        </Button>
      ),
    },
  ];

  return (
    <>
      {loading ? (
        <div className="d-flex justify-content-center align-items-center" style={{ height: '300px' }}>
          <MaterialIcon icon="autorenew" style={{ fontSize: 48, color: '#aaa' }} className="spin" />
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={filter}
          selectableRows
          onSelectedRowsChange={handleChange}
          clearSelectedRows={clearSelection}
          responsive
          pagination
          paginationPerPage={20}
          noDataComponent="Tidak ada aset yang sesuai"
          subHeader
          subHeaderComponent={
            <div className="w-100">
              <div className="aset-bar">
                <div className="aset-bar-cari">
                  <MaterialIcon icon="search" className="aset-bar-ikon" />
                  <Input type="search" value={search} placeholder="Cari nama, nomor, atau lokasi" onChange={(e) => setSearch(e.target.value)} />
                </div>
                <div className="aset-bar-aksi">
                  <Button color="secondary" outline onClick={exportToXLS} title="Ekspor daftar aset sesuai filter ke Excel">
                    <MaterialIcon icon="file_download" /> Ekspor
                  </Button>
                  {aksiUtama}
                </div>
              </div>

              <div className="aset-filter">
                <Input type="select" value={fJenis} onChange={(e) => setFJenis(e.target.value)} aria-label="Jenis aset">
                  <option value="">Semua jenis</option>
                  {jenisAda.map(([kode, nama]) => (
                    <option key={kode} value={kode}>
                      {nama}
                    </option>
                  ))}
                </Input>
                <Input type="select" value={fStatus} onChange={(e) => setFStatus(e.target.value)} aria-label="Kondisi aset">
                  <option value="">Semua kondisi</option>
                  <option value="baik">Baik</option>
                  <option value="rusak">Rusak</option>
                  <option value="hilang">Hilang</option>
                </Input>
                <Input type="select" value={fTahun} onChange={(e) => setFTahun(e.target.value)} aria-label="Tahun perolehan">
                  <option value="">Semua tahun</option>
                  {tahunAda.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Input>
                <Input type="text" placeholder="Penanggung jawab" value={fPemegang} onChange={(e) => setFPemegang(e.target.value)} aria-label="Penanggung jawab" />
                {(fJenis || fStatus || fTahun || fPemegang || search) && (
                  <Button color="link" className="aset-filter-reset" onClick={() => {
                    setFJenis('');
                    setFStatus('');
                    setFTahun('');
                    setFPemegang('');
                    setSearch('');
                  }}>
                    Atur ulang
                  </Button>
                )}
                <span className="aset-filter-info">
                  {filter.length} dari {(listAsset || []).length} aset
                </span>
              </div>

              {selectedAsset.length > 0 && (
                <div className="aset-pilihan" role="status">
                  <span className="aset-pilihan-info">{selectedAsset.length} aset dipilih</span>
                  <div className="aset-pilihan-aksi">
                    <Button size="sm" color="secondary" outline onClick={bukaMassal} title="Ubah penanggung jawab atau lokasi aset terpilih">
                      <MaterialIcon icon="edit_note" /> Ubah Massal
                    </Button>
                    <Button size="sm" color="secondary" outline onClick={bukaCetak} title="Cetak label QR aset terpilih">
                      <MaterialIcon icon="print" /> Cetak Label
                    </Button>
                    <Button size="sm" color="danger" outline onClick={askDelete} title="Pindahkan aset terpilih ke arsip">
                      <MaterialIcon icon="inventory_2" /> Arsipkan
                    </Button>
                    <Button size="sm" color="link" onClick={resetPilihan}>
                      Batal pilih
                    </Button>
                  </div>
                </div>
              )}
            </div>
          }
        />
      )}

      <Modal isOpen={confirmDelete} toggle={() => setConfirmDelete(false)}>
        <ModalHeader toggle={() => setConfirmDelete(false)}>Pindahkan Aset ke Arsip</ModalHeader>
        <ModalBody>
          Pindahkan {selectedAsset.length} aset beserta nomor turunannya ke arsip? Data tidak hilang dan dapat dipulihkan dari tab Arsip.
          <ul className="mt-2">
            {selectedAsset.slice(0, 10).map((a) => (
              <li key={a.id}>
                {a.asset_number} — {a.name}
              </li>
            ))}
            {selectedAsset.length > 10 && <li>dan {selectedAsset.length - 10} lainnya</li>}
          </ul>
          <FormGroup className="mb-0">
            <Label for="alasan_hapus">Alasan penghapusan</Label>
            <Input
              id="alasan_hapus"
              type="textarea"
              rows={2}
              maxLength={255}
              placeholder="Contoh: dijual, rusak berat dihapuskan, salah input"
              value={alasanHapus}
              onChange={(e) => setAlasanHapus(e.target.value)}
            />
          </FormGroup>
        </ModalBody>
        <ModalFooter>
          <Button color="danger" onClick={deleteAsset}>
            Pindahkan ke Arsip
          </Button>
          <Button color="secondary" outline onClick={() => setConfirmDelete(false)}>
            Batal
          </Button>
        </ModalFooter>
      </Modal>

      <Modal isOpen={modalCetak} toggle={() => setModalCetak(false)}>
        <ModalHeader toggle={() => setModalCetak(false)}>Cetak Label Aset</ModalHeader>
        <ModalBody>
          <div className="aset-catatan mb-3">
            {acet.length} label akan dicetak (satu label per unit dari {selectedAsset.length} aset yang dipilih). Pilih ukuran label:
          </div>
          {Object.entries(UKURAN_LABEL).map(([kunci, u]) => (
            <FormGroup check key={kunci} className="mb-2">
              <Input id={`ukuran_${kunci}`} type="radio" name="ukuran_label" checked={ukuranLabel === kunci} onChange={() => setUkuranLabel(kunci)} />
              <Label for={`ukuran_${kunci}`} check>
                {u.nama}
              </Label>
              <div className="aset-catatan">{u.keterangan}</div>
            </FormGroup>
          ))}
        </ModalBody>
        <ModalFooter>
          {/* PDF baru dibuat saat jendela terbuka agar daftar tidak berat */}
          <PDFDownloadLink
            document={<PrintNumber acet={acet} ukuran={ukuranLabel} />}
            fileName={`Label-Aset-PEMA-${new Date().toISOString().slice(0, 10)}.pdf`}
            className="btn btn-primary"
          >
            {({ loading: membuat }) => (membuat ? 'Menyiapkan PDF . . .' : 'Unduh PDF')}
          </PDFDownloadLink>
          <Button color="secondary" outline onClick={() => setModalCetak(false)}>
            Batal
          </Button>
        </ModalFooter>
      </Modal>

      <Modal isOpen={massal} toggle={() => setMassal(false)}>
        <ModalHeader toggle={() => setMassal(false)}>Ubah {selectedAsset.length} Aset Sekaligus</ModalHeader>
        <ModalBody>
          <div className="aset-catatan mb-3">Isi hanya bagian yang ingin diubah. Kolom yang dikosongkan tidak diubah.</div>
          <FormGroup>
            <Label>Penanggung Jawab Baru</Label>
            <Select
              isMulti
              value={mPemegang}
              options={karyawan.data}
              isLoading={karyawan.isLoading}
              onChange={setMPemegang}
              placeholder="Pilih karyawan"
            />
          </FormGroup>
          <DokumenSerah
            beda={bedaMassalHitung()}
            dok={dokMassal}
            onChange={setDokMassal}
            lama={lamaMassal}
            baru={mPemegang}
            barang={selectedAsset.slice(0, 30).map((a) => ({ nama: `${a.name} (${a.asset_number})`, jumlah: Number(a.amount) || 1, satuan: 'Unit', kondisi: 'Baik' }))}
            asset={{ name: 'Aset' }}
          />
          <FormGroup check className="mb-3">
            <Input id="m_turunan" type="checkbox" checked={mTurunan} onChange={(e) => setMTurunan(e.target.checked)} />
            <Label for="m_turunan" check>
              Terapkan juga ke semua nomor turunan
            </Label>
          </FormGroup>
          <FormGroup>
            <Label for="m_tipe">Tipe Lokasi</Label>
            <Input id="m_tipe" type="select" value={mTipe} onChange={(e) => setMTipe(e.target.value)}>
              <option value="">Tidak diubah</option>
              <option value="kantor">Di kantor</option>
              <option value="orang">Melekat pada orang (lepas dari denah)</option>
            </Input>
          </FormGroup>
          {mTipe !== 'orang' && (
            <FormGroup className="mb-0">
              <Label for="m_lokasi">Lokasi Baru</Label>
              <Input id="m_lokasi" type="text" maxLength={255} value={mLokasi} onChange={(e) => setMLokasi(e.target.value)} />
            </FormGroup>
          )}
        </ModalBody>
        <ModalFooter>
          <Button color="primary" onClick={simpanMassal} disabled={menyimpan}>
            {menyimpan ? 'Menyimpan . . .' : 'Simpan'}
          </Button>
          <Button color="secondary" outline onClick={() => setMassal(false)}>
            Batal
          </Button>
        </ModalFooter>
      </Modal>

      <style>
        {`
.spin {
  animation: spin 1s linear infinite;
}
@keyframes spin {
  100% { transform: rotate(360deg); }
}
`}
      </style>
    </>
  );
};

ListAsset.propTypes = {
  listAsset: PropTypes.array,
  loading: PropTypes.bool,
  refetch: PropTypes.func,
  aksiUtama: PropTypes.node,
};

ListAsset.defaultProps = { aksiUtama: null };

export default ListAsset;
