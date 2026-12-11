import React, { useEffect, useState, useRef } from 'react';
import {
  Row,
  Col,
  Badge,
  CardBody,
  Card,
  Modal,
  ModalBody,
  ModalHeader,
  Button,
  ButtonGroup,
  Input,
  FormGroup,
  Label,
} from 'reactstrap';
import Select from 'react-select';
import MaterialIcon from '@material/react-material-icon';
import makeAnimated from 'react-select/animated';
import DataTable from 'react-data-table-component';
import { useQueries } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import useAxios from '../../hooks/useAxios';
import useAuth from '../../hooks/useAuth';
import rupiah from '../../utils/rupiah';
import './Asset.scss';
import RiwayatAsset from './RiwayatAsset';
import { WARNA_STATUS, LABEL_STATUS } from './statusAsset';
import { alert } from '../../components/atoms/Toast';
import HalamanPro from '../../components/HalamanPro';
import PilihPosisiDenah from './PilihPosisiDenah';
import TabAsset from './TabAsset';
import SerahTerimaAsset from './SerahTerimaAsset';
import DokumenSerah, { DOK_KOSONG, bedaPenanggungJawab, dokumenKurang, muatanDokumen } from './DokumenSerah';

const animatedComponents = makeAnimated();

const DetailAsset = () => {  
  const { auth } = useAuth();

  const inputRef = useRef(null);
  const detailRef = useRef(null);
  // const baseURL = process.env.REACT_APP_BASEURL;
  const { assetId } = useParams();
  const [modal, setModal] = useState(false);
  const [modal1, setModal1] = useState(false);
  const [modal2, setModal2] = useState(false);
  const [modalStatus, setModalStatus] = useState(false);
  const [inStatus, setInStatus] = useState('baik');
  const [inCatatan, setInCatatan] = useState('');
  const [inBukti, setInBukti] = useState('');
  const [namaBukti, setNamaBukti] = useState('');
  const [versiRiwayat, setVersiRiwayat] = useState(0);
  const [modalJadi, setModalJadi] = useState(false);
  const [jumlahJadi, setJumlahJadi] = useState('2');
  const [permintaanBA, setPermintaanBA] = useState(null);
  const [dokEdit, setDokEdit] = useState(DOK_KOSONG);
  const [dokChild, setDokChild] = useState(DOK_KOSONG);
  const [lamaChild, setLamaChild] = useState([]);
  const [lamaChildOpsi, setLamaChildOpsi] = useState([]);
  const [nomorChild, setNomorChild] = useState('');
  const [assignedEmployees, setAssignedEmployees] = useState([]);
  const [idChild, setIdChild] = useState();
  const [selectedAsset, setSelectedAsset] = useState([]);
  const [numberChild, setNumberChild] = useState('');

  const [inName, setInName] = useState('');
  const [inPrice, setInPrice] = useState('');
  const [inVendor, setInVendor] = useState('');
  const [inAcquisition, setInAcquisition] = useState('');
  const [inLocation, setInLocation] = useState('');
  const [inLokasiTipe, setInLokasiTipe] = useState('kantor');
  const [posisi, setPosisi] = useState(null);
  const [posisiAwal, setPosisiAwal] = useState(null);
  const [, setSesImg] = useState(new Date());
  const [imgLoaded, setImgLoaded] = useState(false);

  const api = useAxios();

  const result = useQueries({
    queries: [
      {
        queryKey: ['assetDetail', assetId],
        queryFn: () =>
          api.get(`dapi/inven/${assetId}`).then((res) => {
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

  const { refetch: muatUlang } = result[0];
  const refetch = () => {
    setVersiRiwayat((v) => v + 1);
    return muatUlang();
  };
  const isPic = auth.user.roles.includes('PicAsset');
  const punyaChild = !!result[0].data?.has_child;

  const getBase64 = (file) => {
    return new Promise((resolve) => {
      let bUrl = '';
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        bUrl = reader.result;
        resolve(bUrl);
      };
    });
  };

  const toggle1 = () => {
    setModal1(!modal1);
  };
  const toggle2 = () => {
    setModal2(!modal2);
    if (!modal2) {
      setInName(result[0].data.name);
      setInPrice(result[0].data.price);
      setInVendor(result[0].data.vendor);
      setInAcquisition(result[0].data.acquisition);
      setInLocation(result[0].data.location);
      setInLokasiTipe(result[0].data.lokasi_tipe || 'kantor');
      setDokEdit(DOK_KOSONG);
      setPosisi(result[0].data.denah_posisi || null);
      setPosisiAwal(result[0].data.denah_posisi || null);
      const dataMember = [];
      (result[0]?.data?.responsible_list || []).forEach((s) =>
        dataMember.push({ label: s.first_name, value: s.employe_id }),
      );
      setAssignedEmployees(dataMember);
    }
  };

  const toggle = (idd, p, nomor) => {
    setModal(!modal);
    if (!modal) {
      setIdChild(idd);
      setLamaChild((p || []).map((s) => String(s.employe_id)));
      setLamaChildOpsi((p || []).map((s) => ({ value: s.employe_id, label: s.first_name })));
      setNomorChild(nomor || '');
      setDokChild(DOK_KOSONG);
      const dataMember = [];
      (p || []).forEach((s) => dataMember.push({ label: s.first_name, value: s.employe_id }));
      setAssignedEmployees(dataMember);
    }
  };

  const changeAssign = (choice) => {
    setAssignedEmployees(choice);
  };

  const options = { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' };
  const columns = [
    {
      name: 'Nomor Unit',
      selector: (row) => row.asset_number,
      minWidth: '210px',
    },
    {
      name: 'Penanggung Jawab',
      minWidth: '220px',
      wrap: true,
      selector: (row) => (
        <>
          {auth.user.roles.includes('PicAsset') ? (
            <Badge color="warning" onClick={() => toggle(row?.id, row?.res_list, row?.asset_number)} className="ms-2">
              + Tambah
            </Badge>
          ) : ''}
          {row?.res_list?.map((r) => (
            <Badge color="primary" key={r?.employe_id} className="ms-2">
              {r?.first_name}
            </Badge>
          ))}
        </>
      ),
    },
    {
      name: 'Terakhir Diperbarui',
      minWidth: '200px',
      selector: (row) =>
        `${new Date(row.updated_at).toLocaleDateString('en-us', options)} ${new Date(
          row.updated_at,
        ).toLocaleTimeString()} `,
    },
  ];
  useEffect(() => {
    refetch();
  }, [assetId]);

  const valueChild = {
    id: 0,
    responsible: '',
  };

  const addChild = async () => {
    const vadd = { id_parent: +assetId, amount: +numberChild };
    await api
      .post(`dapi/inven/child/add`, vadd)
      .then((res) => {
        if (res?.data?.success) {
          toggle1();
          refetch();
          alert('success', 'Unit berhasil ditambahkan');
        } else {
          alert('error', res?.data?.message || 'failed !!');
        }
      })
      .catch((err) => {
        toggle1();
        alert('error', err?.response?.data?.message || err.message);
      });
  };

  const updateData = async () => {
    const responsible = [];
    (assignedEmployees || []).forEach((r) => responsible.push(`//${r.value}//`));

    const bedaUnit = bedaPenanggungJawab(lamaChild, (assignedEmployees || []).map((r) => r.value));
    const kurangUnit = dokumenKurang(bedaUnit, dokChild);
    if (kurangUnit) {
      alert('error', kurangUnit);
      return;
    }

    valueChild.id = idChild;
    valueChild.responsible = responsible.toLocaleString();
    Object.assign(valueChild, muatanDokumen(bedaUnit, dokChild));

    await api
      .post(`dapi/inven/child/update`, valueChild)
      .then((res) => {
        if (res?.data?.success) {
          toggle();
          refetch();
        }
      })
      .catch((err) => {
        toggle();
        alert('error', err?.response?.data?.message || err.message);
      });
  };

  const handleChange = ({ selectedRows }) => {
    setSelectedAsset(selectedRows);
  };

  const deleteChild = async () => {
    await api
      .post(`dapi/inven/child/del`, { data: selectedAsset })
      .then((res) => {
        if (res?.data?.success) {
          alert('success', `${res?.data?.message}`);
          refetch();
          setSelectedAsset([]);
        } else {
          alert('error', `${res?.data?.message}`);
        }
      })
      .catch((err) => {
        toggle();
        setSelectedAsset([]);
        alert('error', err?.response?.data?.message || err.message);
      });
  };

  const update = async () => {
    const responsible = [];
    (assignedEmployees || []).forEach((r) => responsible.push(`//${r.value}//`));
    const dataUpdate = {
      id: assetId,
      name: inName,
      price: inPrice,
      vendor: inVendor,
      acquisition: inAcquisition,
      lokasi_tipe: inLokasiTipe,
      location: inLokasiTipe === 'orang' ? '' : inLocation,
      responsible: responsible.toLocaleString(),
    };
    if (inLokasiTipe === 'kantor') {
      if (posisi && JSON.stringify(posisi) !== JSON.stringify(posisiAwal)) dataUpdate.denah = posisi;
      else if (!posisi && posisiAwal) dataUpdate.lepas_denah = true;
    }

    const lama = (result[0]?.data?.responsible_list || []).map((r) => String(r.employe_id));
    const baru = (assignedEmployees || []).map((r) => String(r.value));
    const bedaPj = bedaPenanggungJawab(lama, baru);
    const berganti = bedaPj.hapus || bedaPj.tambah || lama.length !== baru.length;

    if (bedaPj.hapus || bedaPj.tambah) {
      const kurang = dokumenKurang(bedaPj, dokEdit);
      if (kurang) {
        alert('error', kurang);
        return;
      }
      Object.assign(dataUpdate, muatanDokumen(bedaPj, dokEdit));
    }

    await api
      .post(`dapi/inven/update`, dataUpdate)
      .then((res) => {
        toggle2();
        if (res?.data?.success) {
          alert('success', `${res?.data?.message}`);
          // penanggung jawab berganti: tawarkan langsung berita acara serah terima
          if (berganti && isPic) setPermintaanBA({ kunci: Date.now(), pihak1: lama[0], pihak2: baru[0] });
          refetch();
        } else {
          alert('error', `${res?.data?.message}`);
        }
      })
      .catch((err) => {
        toggle2();
        alert('error', err?.response?.data?.message || err.message);
      });

  };

  // barang tunggal -> barang berjumlah banyak (nomor turunan ditambah di ujung nomor aset)
  const simpanJadi = async () => {
    const n = Number(jumlahJadi);
    if (!Number.isInteger(n) || n < 2 || n > 999) {
      alert('error', 'Jumlah unit minimal 2 dan maksimal 999');
      return;
    }
    await api
      .post('dapi/inven/child/jadikan', { id: assetId, amount: n })
      .then((res) => {
        alert(res?.data?.success ? 'success' : 'error', res?.data?.message);
        if (res?.data?.success) {
          setModalJadi(false);
          refetch();
        }
      })
      .catch((err) => alert('error', err?.response?.data?.message || err.message));
  };

  const bukaStatus = () => {
    setInStatus(result[0].data?.status || 'baik');
    setInCatatan(result[0].data?.status_catatan || '');
    setInBukti('');
    setNamaBukti('');
    setModalStatus(true);
  };

  const pilihBukti = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(f.type)) {
      alert('error', 'Bukti harus berupa foto (JPG/PNG/WEBP) atau berita acara PDF');
      e.target.value = '';
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      alert('error', 'Ukuran bukti maksimal 10 MB');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setInBukti(reader.result);
      setNamaBukti(f.name);
    };
    reader.readAsDataURL(f);
  };

  const simpanStatus = async () => {
    const sudahAda = result[0].data?.status === inStatus && result[0].data?.status_bukti;
    if (inStatus !== 'baik' && !inBukti && !sudahAda) {
      alert('error', `Lampirkan foto atau berita acara (PDF) sebagai bukti kondisi ${inStatus}`);
      return;
    }
    await api
      .post('dapi/inven/status', { id: assetId, status: inStatus, catatan: inCatatan, bukti: inBukti || undefined })
      .then((res) => {
        if (res?.data?.success) {
          alert('success', res.data.message);
          setModalStatus(false);
          refetch();
        } else {
          alert('error', res?.data?.message || 'failed !!');
        }
      })
      .catch((err) => alert('error', err?.response?.data?.message || err.message));
  };

  const openFile = () => {
    inputRef.current.click();
  };

  const updateImage = async (r) => {
    const dataFile = { id: assetId, file: r };
    await api
      .post(`dapi/inven/update/image`, dataFile)
      .then((rr) => {
        if (rr?.data?.success) {
          alert('success', `${rr?.data?.message}`);
          refetch();
          setSesImg(new Date());
        } else {
          alert('error', rr?.data?.message || `failed !!`);
        }
      })
      .catch((err) => {
        alert('error', err?.response?.data?.message || err.message);
      });
  };

  const handleFileChange = (e) => {
    getBase64(e.target.files[0])
      .then((r) => {
        updateImage(r);
      })
      .catch((err) => {
        console.log(err);
      });
  };

  return (
    <HalamanPro judul="Detail Aset" keterangan="Data, penanggung jawab, unit, dan riwayat aset">
      <TabAsset />
      <Card>        <CardBody>
          <Row className="content flex-column flex-lg-row">              <Col
                xs="12"
                className="py-4 image position-relative order-1"
                lg={{ size: 5, order: 1 }}
                style={{ minHeight: '1px' }}
              >
                <div className="aset-gambar h-100">
                  {!imgLoaded && <MaterialIcon icon="image" style={{ fontSize: 64, opacity: 0.35 }} />}
                  <img
                    src={result[0]?.data?.file_image}
                    alt={result[0]?.data?.name || 'Foto aset'}
                    style={{ display: imgLoaded ? 'block' : 'none', position: imgLoaded ? 'static' : 'absolute' }}
                    onLoad={() => setImgLoaded(true)}
                    onError={() => setImgLoaded(false)}
                  />
                </div>
                {auth.user.roles.includes('PicAsset') ? (
                  <div className="position-absolute top-50 start-50 translate-middle" style={{zIndex:2}}>
                    <Button
                      color="link"
                      className="p-0 border-0 bg-transparent"
                      style={{boxShadow:'none'}}
                      onClick={() => openFile()}
                    >
                      <MaterialIcon icon="photo_camera" style={{fontSize:40, color:'#222'}} />
                    </Button>
                  </div>
                ) : ''}
              </Col>
              <Col
                xs="12"
                className="py-4 text order-2"
                lg={{ size: 7, order: 2 }}
                ref={detailRef}
              >
                <div className="d-flex justify-content-between">
                  <h2 className="mb-0 h4">{result[0].data?.name}</h2>
                  {auth.user.roles.includes('PicAsset') ? (
                    <Button color="dark" size="sm" outline className="pb-0" onClick={toggle2}>
                      <MaterialIcon icon="mode_edit" />
                    </Button>
                  ) : ''}
                </div>

                <hr />

                <table className="aset-kv">
                  <tbody>
                    <tr>
                      <td>Nomor Aset (Induk)</td>
                      <td className="text-end">{result[0].data?.asset_number}</td>
                    </tr>
                    <tr>
                      <td>Jenis</td>
                      <td className="text-end">{result[0].data?.type_name}</td>
                    </tr>
                    <tr>
                      <td>Harga Perolehan</td>
                      <td className="text-end">{rupiah(result[0].data?.price)}</td>
                    </tr>
                    <tr>
                      <td>Nilai Saat Ini</td>
                      <td className="text-end">{rupiah(result[0].data?.current)}</td>
                    </tr>

                    <tr>
                      <td>Vendor</td>
                      <td className="text-end">{result[0].data?.vendor}</td>
                    </tr>
                    <tr>
                      <td>Tanggal Perolehan</td>
                      <td className="text-end">{result[0].data?.acquisition}</td>
                    </tr>
                    <tr>
                      <td>Umur</td>
                      <td className="text-end">{result[0].data?.old}</td>
                    </tr>

                    <tr>
                      <td>Jumlah</td>
                      <td className="text-end">
                        {punyaChild ? `${result[0].data?.amount} unit (bernomor turunan)` : '1 unit (tanpa turunan)'}
                      </td>
                    </tr>
                    <tr>
                      <td>Status</td>
                      <td className="text-end">
                        <Badge color={WARNA_STATUS[result[0].data?.status || 'baik'] || 'secondary'}>
                          {LABEL_STATUS[result[0].data?.status || 'baik']}
                        </Badge>
                        {result[0].data?.status_catatan ? <span className="ms-2">{result[0].data?.status_catatan}</span> : null}
                        {result[0].data?.status_bukti ? (
                          <a className="ms-2" href={`${process.env.REACT_APP_BASEURL}inven/${result[0].data.status_bukti}`} target="_blank" rel="noreferrer">
                            Lihat bukti
                          </a>
                        ) : null}
                        {isPic ? (
                          <Button color="link" size="sm" className="p-0 ms-2" onClick={bukaStatus}>
                            ubah
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                    <tr>
                      <td>Lokasi</td>
                      <td className="text-end">
                        <Badge color={result[0].data?.lokasi_tipe === 'orang' ? 'info' : 'secondary'} className="me-2">
                          {result[0].data?.lokasi_tipe === 'orang' ? 'Melekat pada orang' : 'Di kantor'}
                        </Badge>
                        {result[0].data?.location}
                      </td>
                    </tr>
                    <tr>
                      <td>Terakhir Diperbarui</td>
                      <td className="text-end">
                        {`${new Date(result[0].data?.updated_at).toLocaleDateString(
                          'en-us',
                          options,
                        )} ${new Date(result[0].data?.updated_at).toLocaleTimeString()}`}
                      </td>
                    </tr>
                    <tr>
                      <td>Penanggung Jawab</td>
                      <td className="text-end">
                        {result[0].data?.responsible_list?.map((r) => (
                          <Badge color="primary" key={r?.employe_id} className="ms-2">
                            {r?.first_name}
                          </Badge>
                        ))}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </Col>
          </Row>
          {/* aset tanpa nomor turunan tidak punya daftar unit; penanggung jawabnya diatur lewat Ubah Aset */}
          {punyaChild && (
            <>
            <h5 className="aset-judul-bagian">Daftar Unit</h5>
            <DataTable
              className="mt-0"
              responsive
              columns={columns}
              data={result[0].data?.child}
              pagination
              selectableRows={isPic && punyaChild}
              onSelectedRowsChange={handleChange}
              subHeader
              subHeaderComponent={
              isPic && punyaChild ? (
                <ButtonGroup className="me-auto mt-5" size="sm">
                  <Button
                    className="pb-0"
                    outline
                    disabled={selectedAsset?.length === 0}
                    onClick={deleteChild}
                  >
                    <MaterialIcon icon="delete_forever" /> Hapus Unit
                  </Button>
                  <Button outline color="success" onClick={toggle1}>
                    Tambah Unit
                  </Button>
                </ButtonGroup>):''
              }
            />
            </>
          )}
          {!punyaChild && isPic && (
            <div className="aset-panel mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div>
                <strong>Barang tunggal (tanpa nomor turunan)</strong>
                <div className="aset-catatan">Jika barangnya ternyata berjumlah banyak (mis. kursi), ubah agar tiap unit punya nomor turunan.</div>
              </div>
              <Button
                size="sm"
                color="primary"
                outline
                onClick={() => {
                  setJumlahJadi('2');
                  setModalJadi(true);
                }}
              >
                Ubah menjadi barang berjumlah banyak
              </Button>
            </div>
          )}
          {isPic ? <SerahTerimaAsset assetId={assetId} asset={result[0].data} permintaan={permintaanBA} /> : null}
          {isPic ? <RiwayatAsset assetId={assetId} versi={versiRiwayat} /> : null}
        </CardBody>
      </Card>

      <Modal isOpen={modalStatus} toggle={() => setModalStatus(false)}>
        <ModalHeader toggle={() => setModalStatus(false)}>Status Aset</ModalHeader>
        <ModalBody>
          <FormGroup>
            <Label for="in_status">Kondisi</Label>
            <Input id="in_status" type="select" value={inStatus} onChange={(e) => setInStatus(e.target.value)}>
              <option value="baik">Baik</option>
              <option value="rusak">Rusak</option>
              <option value="hilang">Hilang</option>
            </Input>
          </FormGroup>
          {inStatus !== 'baik' && (
            <FormGroup>
              <Label for="in_catatan">Catatan (wajib)</Label>
              <Input
                id="in_catatan"
                type="textarea"
                rows={2}
                maxLength={255}
                placeholder="Contoh: layar pecah, hilang saat perjalanan dinas"
                value={inCatatan}
                onChange={(e) => setInCatatan(e.target.value)}
              />
            </FormGroup>
          )}
          {inStatus !== 'baik' && (
            <FormGroup>
              <Label for="in_bukti">Bukti: foto atau berita acara PDF (wajib)</Label>
              <Input id="in_bukti" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={pilihBukti} />
              {namaBukti && <div className="small text-success mt-1">Terlampir: {namaBukti}</div>}
              {!namaBukti && result[0].data?.status === inStatus && result[0].data?.status_bukti && (
                <div className="small text-muted mt-1">Bukti sebelumnya masih dipakai bila tidak diganti.</div>
              )}
            </FormGroup>
          )}
          <div className="d-grid gap-2 mt-3">
            <Button onClick={simpanStatus}>Simpan Status</Button>
          </div>
        </ModalBody>
      </Modal>

      <Modal isOpen={modal} toggle={toggle}>
        <ModalHeader toggle={toggle}>Penanggung Jawab Unit</ModalHeader>
        <ModalBody>
          <Select
            components={animatedComponents}
            isMulti
            value={assignedEmployees}
            options={result[1].data}
            onChange={changeAssign}
            isClearable={assignedEmployees.some((v) => !v.isFixed)}
          />

          <div className="mt-3">
            <DokumenSerah beda={bedaPenanggungJawab(lamaChild, (assignedEmployees || []).map((r) => r.value))} dok={dokChild}
              onChange={setDokChild}
              lama={lamaChildOpsi}
              baru={assignedEmployees || []}
              asset={{ name: result[0]?.data?.name }}
              unit={nomorChild ? [nomorChild] : []}
            />
          </div>
          <div className="d-grid gap-2">
            <Button onClick={() => updateData()}>Simpan</Button>
          </div>
        </ModalBody>
      </Modal>

      <Modal isOpen={modalJadi} toggle={() => setModalJadi(false)}>
        <ModalHeader toggle={() => setModalJadi(false)}>Ubah Menjadi Barang Berjumlah Banyak</ModalHeader>
        <ModalBody>
          <FormGroup>
            <Label for="jumlah_jadi">Jumlah unit seluruhnya</Label>
            <Input id="jumlah_jadi" type="number" min={2} max={999} value={jumlahJadi} onChange={(e) => setJumlahJadi(e.target.value)} />
          </FormGroup>
          <div className="aset-catatan">
            Unit yang sudah ada menjadi <strong>{result[0].data?.asset_number}-001</strong>
            {Number(jumlahJadi) >= 2 ? `, lalu ${result[0].data?.asset_number}-002 sampai ${result[0].data?.asset_number}-${String(Math.min(999, Number(jumlahJadi))).padStart(3, '0')}` : ''}. Posisi di denah, riwayat servis, dan QR unit yang lama tetap berlaku, tetapi label cetak unit lama perlu dicetak ulang karena nomornya berubah.
          </div>
          <div className="d-grid gap-2 mt-3">
            <Button color="primary" onClick={simpanJadi}>
              Ubah
            </Button>
          </div>
        </ModalBody>
      </Modal>

      <Modal isOpen={modal1} toggle={toggle1}>
        <ModalHeader toggle={toggle1}>Tambah Unit</ModalHeader>
        <ModalBody>
          <Input type="number" min="1" onChange={(e) => setNumberChild(e.target.value)} />

          <div className="d-grid gap-2 mt-3">
            <Button onClick={() => addChild()}>Tambah</Button>
          </div>
        </ModalBody>
      </Modal>

      {/* modal edit */}
      <Modal isOpen={modal2} toggle={toggle2} scrollable fullscreen="sm" size="lg">
        <ModalHeader toggle={toggle2}>Ubah Data Aset</ModalHeader>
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
            <Label for="in_harga_beli">Harga Beli</Label>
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
              accept="image/*"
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
              onChange={(e) => setInAcquisition(e.target.value)}
              value={inAcquisition}
            />
          </FormGroup>

          <FormGroup>
            <Label className="d-block">Lokasi</Label>
            <FormGroup check inline>
              <Input id="ed_kantor" type="radio" name="ed_lokasi_tipe" checked={inLokasiTipe === 'kantor'} onChange={() => setInLokasiTipe('kantor')} />
              <Label for="ed_kantor" check>
                Di kantor
              </Label>
            </FormGroup>
            <FormGroup check inline>
              <Input id="ed_orang" type="radio" name="ed_lokasi_tipe" checked={inLokasiTipe === 'orang'} onChange={() => setInLokasiTipe('orang')} />
              <Label for="ed_orang" check>
                Melekat pada orang
              </Label>
            </FormGroup>
            <div className="text-muted small">
              {inLokasiTipe === 'kantor'
                ? 'Isi ruangan/letaknya. Unit bisa ditandai pada denah kantor.'
                : 'Lokasi mengikuti penanggung jawab setiap unit, tidak ada posisi di denah.'}
            </div>
          </FormGroup>

          {inLokasiTipe === 'kantor' && (
            <FormGroup>
              <PilihPosisiDenah value={posisi} onChange={setPosisi} idParent={Number(assetId)} />
            </FormGroup>
          )}

          {inLokasiTipe === 'kantor' && (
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
              components={animatedComponents}
              isMulti
              value={assignedEmployees}
              options={result[1].data}
              onChange={changeAssign}
            />
          </FormGroup>

          <DokumenSerah
            beda={bedaPenanggungJawab((result[0]?.data?.responsible_list || []).map((r) => r.employe_id), (assignedEmployees || []).map((r) => r.value))}
            dok={dokEdit}
            onChange={setDokEdit}
            lama={(result[0]?.data?.responsible_list || []).map((r) => ({ value: r.employe_id, label: r.first_name }))}
            baru={assignedEmployees || []}
            asset={{ name: result[0]?.data?.name }}
            unit={(result[0]?.data?.child || []).map((c) => c.asset_number)}
          />

          <FormGroup>
            <div className="d-grid gap-2 mt-4">
              <Button type="submit" onClick={update}>
                Simpan Perubahan
              </Button>
            </div>
          </FormGroup>
        </ModalBody>
      </Modal>

      <input
        style={{ display: 'none' }}
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleFileChange(e)}
      />
    </HalamanPro>
  );
};

export default DetailAsset;
