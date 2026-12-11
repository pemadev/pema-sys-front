import React, { useEffect, useState } from 'react';
import { Button, Input, Modal, ModalBody, ModalHeader, FormGroup, Label } from 'reactstrap';
import DataTable from 'react-data-table-component';
import { useNavigate } from 'react-router-dom';
import PropTypes from 'prop-types';
import './Asset.scss';
import useAxios from '../../hooks/useAxios';
import { alert } from '../../components/atoms/Toast';
import { onAvatarError, fotoKaryawan } from '../../utils/defaultAvatar';


// perkecil foto (sisi terpanjang 1280 px, JPEG) agar unggahan ringan
const perkecilFoto = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const skala = Math.min(1, 1280 / Math.max(img.width, img.height));
        const kanvas = document.createElement('canvas');
        kanvas.width = Math.round(img.width * skala);
        kanvas.height = Math.round(img.height * skala);
        kanvas.getContext('2d').drawImage(img, 0, 0, kanvas.width, kanvas.height);
        resolve(kanvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

const AssetOnMe = ({ onMe, handleChange, refetch1, refetch2 }) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState([]);
  const [modal, setModal] = useState(false);
  const [complaint, setComplaint] = useState('');
  const [foto, setFoto] = useState([]);
  const [assetId, setAssetId] = useState();
  const navigate = useNavigate();

  const api = useAxios();
  const toggle = (id) => {
    setModal(!modal);
    if (!modal) {
      setAssetId(id);
      setFoto([]);
    }
  };
  const go = (r) => {
    navigate(`${r.id}`);
  };
  const columns = [
    {
      name: 'Aksi',
      minWidth: '240px',
      selector: (row) => (
        <>
          <Button
            color="info"
            outline
            size="sm"
            className='me-2'
            style={{ minWidth: '120px' }}
            onClick={() => toggle(row.id)}
            disabled={row.request_service}
          >
            {row.request_service ? 'Sudah Diajukan' : 'Ajukan Servis'}
          </Button>
          <Button color="primary" outline onClick={() => go(row)} size="sm">
            Detail
          </Button></>

      ),
    },
    {
      name: 'Nomor Unit',
      selector: (row) => row.asset_number,
      minWidth: '200px',
    },
    {
      name: 'Nama Aset',
      selector: (row) => row.name,
      minWidth: '180px',
      wrap: true,
    },
    {
      name: 'Penanggung Jawab',
      selector: (row) => (
        <div className="member">
          {row.res_list?.map((m, r) =>
            r < 3 ? (
              <img
                key={m?.employe_id}
                src={fotoKaryawan(m?.employe_id)}
                className="rounded-circle"
                alt="avatar"
                width="35"
                height="35"
                onError={onAvatarError}
              />
            ) : (
              <img
                src="https://cdn5.vectorstock.com/i/1000x1000/38/64/color-circle-with-plus-icon-vector-13503864.jpg"
                className="rounded-circle img-pluss"
                alt="avatar"
                width="20"
                height="20"
              />
            ),
          )}
        </div>
      ),
    },

  ];

  const submit = async () => {
    const vadd = { complaint, asset_child: assetId, foto };
    if (complaint === '') {
      alert('error', 'Keluhan wajib diisi.');
    } else {
      await api
        .post(`dapi/inv/rservice`, vadd)
        .then((res) => {
          if (res?.data?.success) {
            toggle();
            handleChange('', '3');
            alert('success', 'Pengajuan servis berhasil dikirim');
            refetch2();
            refetch1();
          }
        })
        .catch((err) => {
          toggle();

          alert('error', err?.response?.data?.message || err.message);
        });
    }

  };

  useEffect(() => {
    setFilter(onMe);
    // setSesImg(new Date());
  }, [onMe]);

  useEffect(() => {
    const q = search.toLocaleLowerCase();
    const result = onMe?.filter(
      (p) => p.name?.toLocaleLowerCase().includes(q) || p.asset_number?.toLocaleLowerCase().includes(q),
    );
    setFilter(result);
  }, [search]);

  return (
    <>
      <DataTable
        columns={columns}
        data={filter}
        responsive
        pagination
        noDataComponent="Belum ada aset yang menjadi tanggung jawab Anda"
        subHeader
        subHeaderComponent={
          <div className="aset-toolbar">
            <span className="aset-catatan">Aset yang menjadi tanggung jawab Anda</span>
            <Input
              type="search"
              value={search}
              placeholder="Cari nama atau nomor aset"
              className="aset-cari"
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        }
      />

      <Modal isOpen={modal} toggle={toggle}>
        <ModalHeader toggle={toggle}>Pengajuan Servis</ModalHeader>
        <ModalBody>
          <FormGroup>
            <Label for="in_location">Keluhan atau Kerusakan</Label>
            <Input
              id="in_location"
              name="in_location"
              type="textarea"
              onChange={(e) => setComplaint(e.target.value)}
              value={complaint}
            />
          </FormGroup>
          <FormGroup>
            <Label for="in_foto_servis">Foto bukti kerusakan (opsional, maksimal 3)</Label>
            <Input
              id="in_foto_servis"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={foto.length >= 3}
              onChange={async (e) => {
                const berkas = Array.from(e.target.files || []).slice(0, 3 - foto.length);
                e.target.value = '';
                try {
                  const hasil = await Promise.all(berkas.map(perkecilFoto));
                  setFoto((f) => [...f, ...hasil].slice(0, 3));
                } catch (err) {
                  alert('error', 'Foto tidak dapat dibaca, gunakan berkas JPG/PNG/WEBP');
                }
              }}
            />
            {foto.length > 0 && (
              <div className="d-flex flex-wrap gap-2 mt-2">
                {foto.map((f, i) => (
                  <div key={f.slice(-48)} style={{ position: 'relative' }}>
                    <img src={f} alt={`Foto bukti ${i + 1}`} style={{ width: 84, height: 84, objectFit: 'cover', borderRadius: 8, border: '1px solid #ddd' }} />
                    <Button
                      size="sm"
                      color="danger"
                      aria-label="Hapus foto"
                      style={{ position: 'absolute', top: -8, right: -8, padding: '0 6px', lineHeight: '18px', borderRadius: '50%' }}
                      onClick={() => setFoto((l) => l.filter((_, n) => n !== i))}
                    >
                      &times;
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </FormGroup>
          <FormGroup>
            <div className="d-grid gap-2 mt-4">
              <Button type="submit" onClick={submit}>
                Kirim Pengajuan
              </Button>
            </div>
          </FormGroup>
        </ModalBody>
      </Modal>
    </>
  );
};

AssetOnMe.propTypes = {
  onMe: PropTypes.array,
  handleChange: PropTypes.func,
  refetch1: PropTypes.func,
  refetch2: PropTypes.func
};

export default AssetOnMe;
