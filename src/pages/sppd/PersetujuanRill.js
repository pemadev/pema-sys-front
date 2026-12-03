import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { Alert, Button, Card, CardBody, Container, Input } from 'reactstrap';

const base = `${process.env.REACT_APP_BASEURL}`.replace(/\/$/, '');

// Halaman publik (tanpa login): pelaksana SPPD non-karyawan menandatangani daftar rincian pengeluaran riil lewat tautan email
const PersetujuanRill = () => {
  const { token } = useParams();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [pesan, setPesan] = useState('');
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await axios.get(`${base}/dapi/sppd/public/rill/${token}`);
      setInfo(res.data.data);
    } catch (e) {
      setError('Tautan tidak valid.');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const jawab = async (hasil) => {
    setSaving(true);
    setError('');
    try {
      const res = await axios.post(`${base}/dapi/sppd/public/rill/${token}`, { hasil, catatan });
      setPesan(res.data.message);
      await load();
    } catch (e) {
      setError(e.response?.data?.message || 'Gagal menyimpan jawaban');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Container className="py-4" style={{ maxWidth: 640 }}>
      {error && <Alert color="danger">{error}</Alert>}
      {pesan && <Alert color="success">{pesan}</Alert>}
      {info && (
        <Card>
          <CardBody>
            <h5>Tanda Tangan Daftar Rincian Pengeluaran Riil</h5>
            <div className="table-responsive">
<table className="table table-sm mt-3">
              <tbody>
                <tr>
                  <td>Nama</td>
                  <td>
                    <b>{info.nama}</b>
                  </td>
                </tr>
                <tr>
                  <td>Jabatan</td>
                  <td>{info.jabatan || '-'}</td>
                </tr>
                <tr>
                  <td>Nomor SPPD</td>
                  <td>{info.nomor}</td>
                </tr>
                <tr>
                  <td>Tujuan</td>
                  <td>
                    {(info.tujuan || []).map((t) => (
                      <div key={t}>{t}</div>
                    ))}
                  </td>
                </tr>
              </tbody>
            </table>
</div>
            {info.berkas ? (
              <p>
                <a href={`${base}/sppd/${info.berkas}`} target="_blank" rel="noreferrer">
                  Lihat dokumen daftar rincian pengeluaran riil
                </a>
              </p>
            ) : null}
            <p>
              Dengan menandatangani, Anda menyatakan bahwa jumlah uang pada daftar tersebut benar-benar dikeluarkan untuk pelaksanaan perjalanan dinas dan bersedia menyetorkan
              kelebihannya ke Perusahaan bila di kemudian hari terdapat kekeliruan bukti pendukung.
            </p>
            {info.sudah_dipakai ? (
              <Alert color="secondary" className="mb-0">
                Jawaban sudah tercatat: {info.hasil === 'setuju' ? 'ditandatangani' : 'ditolak'}.
              </Alert>
            ) : info.kedaluwarsa ? (
              <Alert color="warning" className="mb-0">
                Tautan sudah kedaluwarsa. Minta pengaju mengirim ulang.
              </Alert>
            ) : (
              <>
                <Input type="textarea" rows={2} maxLength={200} placeholder="Catatan (opsional)" value={catatan} onChange={(e) => setCatatan(e.target.value)} />
                <div className="d-flex gap-2 mt-3">
                  <Button color="primary" disabled={saving} onClick={() => jawab('setuju')}>
                    Tandatangani
                  </Button>
                  <Button outline color="danger" disabled={saving} onClick={() => jawab('tolak')}>
                    Tolak
                  </Button>
                </div>
              </>
            )}
          </CardBody>
        </Card>
      )}
    </Container>
  );
};

export default PersetujuanRill;
