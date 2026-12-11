import React, { useState, useEffect } from 'react';
import Select from 'react-select';
import dayjs from 'dayjs';
import makeAnimated from 'react-select/animated';
import { Button, Modal, ModalHeader, ModalBody, FormGroup, Label, Input } from 'reactstrap';
import PropTypes from 'prop-types';
import MaterialIcon from '@material/react-material-icon';
import { useQueries } from '@tanstack/react-query';
import useAxios from '../../hooks/useAxios';
import { alert } from '../../components/atoms/Toast';
import PilihPosisiDenah from './PilihPosisiDenah';

const animatedComponents = makeAnimated();

const NewAsset = ({ refetch }) => {
  const [modal, setModal] = useState(false);
  const [categories, setCategories] = useState([]);
  const [employees, setemployees] = useState([]);

  const [inName, setInName] = useState('');
  const [inType, setInType] = useState('');
  const [inPrice, setInPrice] = useState('');
  const [inLocation, setInLocation] = useState('');
  const [lokasiTipe, setLokasiTipe] = useState('kantor');
  const [posisi, setPosisi] = useState(null);
  const [inAmount, setInAmount] = useState('');
  // true = barang berjumlah banyak dengan nomor turunan (mis. kursi); false = satu barang
  const [punyaChild, setPunyaChild] = useState(false);
  const [inImage, setInImage] = useState('');
  const [inVendor, setInVendor] = useState('');
  const [inAcquisition, setInAcquisition] = React.useState('');
  const [assignedEmployees, setAssignedEmployees] = useState([]);
  const [saving, setSaving] = useState(false);

  const toggle = () => {
    setModal(!modal);
  };

  const valueSubmit = {
    name: '',
    type: '',
    price: 0,
    vendor: '',
    acquisition: dayjs(),
    file: '',
    location: '',
    responsible: '',
    amount: 0,
  };
  const api = useAxios();

  const re = useQueries({
    queries: [
      {
        queryKey: ['category', 0],
        queryFn: () =>
          api.get(`dapi/inven/category`).then((res) => {
            return res.data.data;
          }),
      },
      {
        queryKey: ['assigne', 1],
        queryFn: () =>
          api.get(`api/employe/assignment-list?search=all`).then((res) => {
            return res.data.data;
          }),
      },
    ],
  });

  useEffect(() => {
    setCategories(re[0].data);
    setemployees(re[1].data);
  }, [re[0].data, re[1].data]);

  const saveData = async () => {
    if (saving) return;
    if (punyaChild && inAmount !== '' && (+inAmount < 1 || !Number.isInteger(+inAmount))) {
      alert('error', 'Jumlah minimal 1');
      return;
    }
    if (
      inName !== '' &&
      inType !== '' &&
      inPrice !== '' &&
      inAcquisition !== '' &&
      inImage !== '' &&
      (!punyaChild || inAmount !== '') &&
      (lokasiTipe === 'orang' || inLocation !== '') &&
      assignedEmployees?.length !== 0
    ) {
      const assigne = [];
      assignedEmployees.map((r) => assigne.push(`//${r?.value}//`));
      valueSubmit.name = inName;
      valueSubmit.type = inType;
      valueSubmit.price = inPrice;
      valueSubmit.vendor = inVendor;
      valueSubmit.acquisition = dayjs(inAcquisition);
      valueSubmit.file = inImage;
      valueSubmit.punya_child = punyaChild;
      valueSubmit.amount = punyaChild ? inAmount : 1;
      valueSubmit.lokasi_tipe = lokasiTipe;
      valueSubmit.location = lokasiTipe === 'orang' ? '' : inLocation;
      valueSubmit.responsible = assigne.toLocaleString();
      valueSubmit.denah = lokasiTipe === 'kantor' && posisi ? posisi : null;
      setSaving(true);
      await api
        .post(`dapi/inven/add`, valueSubmit)
        .then((res) => {
          console.log(res);
          if (res?.data?.success) {
            toggle();
            refetch();
            alert('success', res?.data?.message || 'Aset berhasil disimpan');
            setInName('');
            setInType('');
            setInPrice('');
            setInVendor('');
            setInAcquisition('');
            setInImage('');
            setInAmount('');
            setPunyaChild(false);
            setInLocation('');
            setLokasiTipe('kantor');
            setPosisi(null);
            setAssignedEmployees([]);
          } else {
            alert('error', res?.data?.message || 'Gagal menyimpan');
          }
        })
        .catch((err) => {
          // keep the form open so nothing typed is lost
          alert('error', err?.response?.data?.message || err.message);
        })
        .finally(() => setSaving(false));
    } else {
      alert('error', 'Lengkapi semua isian yang wajib.');
    }
  };

  const getBase64 = (file) => {
    return new Promise((resolve) => {
      let baseURL = '';
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        baseURL = reader.result;
        resolve(baseURL);
      };
    });
  };

  const handleFileChange = (e) => {
    getBase64(e.target.files[0])
      .then((result) => {
        setInImage(result);
      })
      .catch((err) => {
        console.log(err);
      });
  };

  const changeAssign = (choice) => {
    setAssignedEmployees(choice);
  };

  return (
    <>
      <Button color="primary" onClick={toggle}>
        <MaterialIcon icon="add" /> Tambah Aset
      </Button>

      <Modal isOpen={modal} toggle={toggle} scrollable fullscreen="sm" size="lg">
        <ModalHeader toggle={toggle}>Tambah Aset</ModalHeader>
        <ModalBody>
          <FormGroup>
            <Label for="in_name">Nama Aset</Label>
            <Input
              id="in_name"
              name="in_name"
              type="text"
              onChange={(e) => setInName(e.target.value)}
              value={inName}
            />
          </FormGroup>

          <FormGroup>
            <Label for="typeselect">Jenis Aset</Label>
            <Input
              id="typeselect"
              name="select"
              type="select"
              value={inType}
              onChange={(e) => setInType(e.target.value)}
            >
              <option value="">Pilih jenis</option>
              {categories?.map((c) => (
                <option key={c?.id} value={c?.code}>
                  {c?.name}
                </option>
              ))}
            </Input>
          </FormGroup>

          <FormGroup>
            <Label for="in_harga_beli">Harga Beli (per unit)</Label>
            <Input
              id="in_harga_beli"
              name="in_harga_beli"
              type="number"
              onChange={(e) => setInPrice(e.target.value)}
              value={inPrice}
            />
          </FormGroup>

          <FormGroup>
            <Label for="in_vendor">
              Vendor <small>(opsional)</small>
            </Label>
            <Input
              id="in_vendor"
              name="in_vendor"
              type="text"
              onChange={(e) => setInVendor(e.target.value)}
              value={inVendor}
            />
          </FormGroup>

          <FormGroup>
            <Label for="time">Tanggal Perolehan</Label>
            <Input
              id="time"
              name="date"
              placeholder="date placeholder"
              type="date"
              // defaultValue={inAcquisition}
              onChange={(e) => setInAcquisition(e.target.value)}
              value={inAcquisition}
            />
          </FormGroup>

          <FormGroup check className="mb-3">
            <Input
              id="in_punya_child"
              type="checkbox"
              checked={punyaChild}
              onChange={(e) => setPunyaChild(e.target.checked)}
            />
            <Label for="in_punya_child" check>
              Barang berjumlah banyak (punya nomor turunan, mis. kursi)
            </Label>
            <div className="text-muted small">
              Kosongkan bila hanya satu barang. Tiap unit pada barang bernomor turunan mendapat nomor sendiri (-001, -002, ...).
            </div>
          </FormGroup>

          {punyaChild && (
            <FormGroup>
              <Label for="in_amount">Jumlah unit</Label>
              <Input
                id="in_amount"
                name="in_amount"
                type="number"
                min="1"
                onChange={(e) => setInAmount(e.target.value)}
                value={inAmount}
              />
            </FormGroup>
          )}

          <FormGroup>
            <Label for="file">Foto Aset</Label>
            <Input
              id="file"
              name="file"
              type="file"
              onChange={(e) => handleFileChange(e)}
              accept="image/*"
            />
          </FormGroup>

          <FormGroup>
            <Label className="d-block">Lokasi</Label>
            <FormGroup check inline>
              <Input id="na_kantor" type="radio" name="na_lokasi_tipe" checked={lokasiTipe === 'kantor'} onChange={() => setLokasiTipe('kantor')} />
              <Label for="na_kantor" check>
                Di kantor
              </Label>
            </FormGroup>
            <FormGroup check inline>
              <Input id="na_orang" type="radio" name="na_lokasi_tipe" checked={lokasiTipe === 'orang'} onChange={() => setLokasiTipe('orang')} />
              <Label for="na_orang" check>
                Melekat pada orang
              </Label>
            </FormGroup>
            <div className="text-muted small">
              {lokasiTipe === 'kantor'
                ? 'Isi ruangan/letaknya. Unit bisa ditandai pada denah kantor.'
                : 'Lokasi mengikuti penanggung jawab setiap unit, tidak ada posisi di denah.'}
            </div>
          </FormGroup>

          {lokasiTipe === 'kantor' && (
            <FormGroup>
              <PilihPosisiDenah value={posisi} onChange={setPosisi} />
            </FormGroup>
          )}

          {lokasiTipe === 'kantor' && (
            <FormGroup>
              <Label for="in_location">Detail Lokasi</Label>
              <Input
                id="in_location"
                name="in_location"
                type="textarea"
                onChange={(e) => setInLocation(e.target.value)}
                value={inLocation}
              />
            </FormGroup>
          )}

          <FormGroup>
            <Label for="in_responsible">Penanggung Jawab</Label>
            <Select
              // closeMenuOnSelect={true}
              components={animatedComponents}
              isMulti
              value={assignedEmployees}
              options={employees}
              onChange={changeAssign}
              //   isClearable={assignedEmployees.some((v) => !v.isFixed)}
            />
          </FormGroup>

          <FormGroup>
            <div className="d-grid gap-2 mt-4">
              <Button type="submit" onClick={() => saveData()} disabled={saving}>
                {saving ? 'Menyimpan . . .' : 'Simpan'}
              </Button>
            </div>
          </FormGroup>
        </ModalBody>
      </Modal>
    </>
  );
};

NewAsset.propTypes = {
  refetch: PropTypes.func,
};

export default NewAsset;
