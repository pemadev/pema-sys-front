import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container, Card, CardBody, Row, Col, Badge, Button } from 'reactstrap';
import MaterialIcon from '@material/react-material-icon';
import useAxios from '../../hooks/useAxios';
import useAuth from '../../hooks/useAuth';
import { WARNA_STATUS, LABEL_STATUS } from './statusAsset';
import HalamanPro from '../../components/HalamanPro';
import './Asset.scss';

// Hasil pindai QR label aset (id = id unit). Halaman ini wajib login.
const Scan = () => {
  const { assetId } = useParams();
  const api = useAxios();
  const { auth } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [galat, setGalat] = useState('');
  const [imgLoaded, setImgLoaded] = useState(false);

  useEffect(() => {
    setData(null);
    setGalat('');
    setImgLoaded(false);
    api
      .get(`dapi/inven/scan/${assetId}`)
      .then((res) => setData(res.data.data))
      .catch((err) => setGalat(err?.response?.data?.message || err.message));
  }, [assetId]);

  const baris = data
    ? [
        ['Nomor Unit', data.asset_number],
        ['Nomor Induk', data.parent_number],
        ['Jenis', data.type_name],
        ['Lokasi', data.location],
        ['Tanggal Perolehan', data.acquisition],
        ['Umur', data.old],
        [
          'Status',
          <Badge key="status" color={WARNA_STATUS[data.status] || 'secondary'}>
            {LABEL_STATUS[data.status] || data.status}
          </Badge>,
        ],
        [
          'Terakhir Diperbarui',
          data.updated_at ? new Date(data.updated_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-',
        ],
      ]
    : [];

  return (
    <Container className="py-3">
      <HalamanPro judul="Verifikasi Aset" keterangan="Data aset hasil pindai label QR">
      <Card>
        <CardBody>
          {galat && <div className="text-danger">{galat}</div>}
          {!galat && !data && <div className="text-muted">Memuat . . .</div>}
          {data && (
            <Row className="content flex-column flex-lg-row">
              <Col xs="12" className="py-4 image position-relative order-1" lg={{ size: 5, order: 1 }} style={{ minHeight: '1px' }}>
                <div className="aset-gambar" style={{ aspectRatio: '1 / 1' }}>
                  {!imgLoaded && <MaterialIcon icon="image" style={{ fontSize: 64, opacity: 0.35 }} />}
                  <img
                    src={data.file_image}
                    alt={data.name || 'Foto aset'}
                    style={{ display: imgLoaded ? 'block' : 'none', position: imgLoaded ? 'static' : 'absolute' }}
                    onLoad={() => setImgLoaded(true)}
                    onError={() => setImgLoaded(false)}
                  />
                </div>
              </Col>
              <Col xs="12" className="py-4 text order-2" lg={{ size: 7, order: 2 }}>
                <h2 className="mb-0 h4">{data.name}</h2>
                <hr />
                <table className="aset-kv">
                  <tbody>
                    {baris.map(([label, nilai]) => (
                      <tr key={label}>
                        <td>{label}</td>
                        <td className="text-end">{nilai}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {auth?.user.roles.includes('PicAsset') && (
                  <Button color="primary" outline className="mt-3" onClick={() => navigate('/asset')}>
                    Buka Menu Aset
                  </Button>
                )}
              </Col>
            </Row>
          )}
        </CardBody>
      </Card>
      </HalamanPro>
    </Container>
  );
};

export default Scan;
