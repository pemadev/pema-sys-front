import React, { useEffect, useState } from 'react';
import DataTable from 'react-data-table-component';
import { Button } from 'reactstrap';
import useAxios from '../../hooks/useAxios';
import { alert } from '../../components/atoms/Toast';

const ArsipAsset = () => {
  const api = useAxios();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pilih, setPilih] = useState([]);
  const [bersih, setBersih] = useState(false);

  const muat = () => {
    setLoading(true);
    api
      .get('dapi/inven/arsip')
      .then((res) => setData(res.data.data || []))
      .catch((err) => alert('error', err?.response?.data?.message || err.message))
      .finally(() => setLoading(false));
  };

  useEffect(muat, []);

  const pulihkan = () => {
    if (!pilih.length) {
      alert('error', 'Pilih asset yang akan dipulihkan');
      return;
    }
    api
      .post('dapi/inven/restore', { ids: pilih.map((p) => p.id) })
      .then((res) => {
        alert(res.data.success ? 'success' : 'error', res.data.message);
        setPilih([]);
        setBersih(!bersih);
        muat();
      })
      .catch((err) => alert('error', err?.response?.data?.message || err.message));
  };

  const kolom = [
    { name: 'Nomor Aset', minWidth: '190px', selector: (r) => r.asset_number, sortable: true },
    { name: 'Nama Aset', minWidth: '180px', selector: (r) => r.name, sortable: true, grow: 2 },
    { name: 'Unit', minWidth: '70px', selector: (r) => r.amount, width: '80px' },
    { name: 'Alasan Dihapus', minWidth: '180px', selector: (r) => r.alasan_hapus, grow: 2, wrap: true },
    { name: 'Dihapus Oleh', selector: (r) => r.dihapus_nama },
    {
      name: 'Tanggal',
      selector: (r) => (r.deleted_at ? new Date(r.deleted_at).toLocaleDateString('id-ID') : '-'),
      sortable: true,
    },
  ];

  return (
    <DataTable
      columns={kolom}
      data={data}
      progressPending={loading}
      selectableRows
      onSelectedRowsChange={({ selectedRows }) => setPilih(selectedRows)}
      clearSelectedRows={bersih}
      responsive
      pagination
      paginationPerPage={20}
      subHeader
      subHeaderComponent={
        <div className="aset-toolbar">
          <span className="aset-catatan">Aset yang dihapus dipindahkan ke sini dan dapat dipulihkan.</span>
          <Button color="success" outline disabled={!pilih.length} onClick={pulihkan}>
            Pulihkan ({pilih.length})
          </Button>
        </div>
      }
      noDataComponent="Arsip kosong"
    />
  );
};

export default ArsipAsset;
