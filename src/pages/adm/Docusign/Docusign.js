import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Table } from 'reactstrap';
import dayjs from 'dayjs';
import useAxios from '../../../hooks/useAxios';
import DocusignForm from './DocusignForm';
import PopupConfirmation from '../../../components/popup/PopupConfirmation';
import { siapkanTab, tampilkanBerkas, tutupTab } from '../../../utils/bukaDokumen';

const STATUS = {
  pending: { color: 'warning', label: 'Menunggu' },
  completed: { color: 'success', label: 'Selesai' },
  cancelled: { color: 'secondary', label: 'Dibatalkan' },
};

const Docusign = () => {
  const api = useAxios();
  const [docs, setDocs] = useState([]);
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState(null);
  const [cancelId, setCancelId] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(() => {
    api.get('dapi/docusign').then((res) => setDocs(res.data.data)).catch(() => setDocs([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Email goes out after the response, so keep refreshing while any is still being sent
  const sending = docs.some(
    (d) =>
      d.status === 'pending' &&
      d.signers.some((s) => s.status === 'pending' && !s.notified_at && !d.signers.some((x) => x.sign_order < s.sign_order && x.status !== 'signed')),
  );
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    if (!sending) {
      setGaveUp(false);
      return undefined;
    }
    let ticks = 0;
    const timer = setInterval(() => {
      ticks += 1;
      if (ticks >= 30) {
        clearInterval(timer);
        setGaveUp(true);
        return;
      }
      load();
    }, 4000);
    return () => clearInterval(timer);
  }, [sending, load]);

  const act = async (fn, okMsg) => {
    try {
      const res = await fn();
      setMsg({ color: 'success', text: okMsg || res.data.message });
      load();
    } catch (e) {
      setMsg({ color: 'danger', text: e.response?.data?.message || 'Terjadi kesalahan' });
    }
  };

  const confirmCancel = async () => {
    setCancelling(true);
    await act(() => api.post(`dapi/docusign/detail/${cancelId}/cancel`));
    setCancelling(false);
    setCancelId(null);
  };

  const download = async (doc, type) => {
    const tab = siapkanTab();
    try {
      const res = await api.get(`dapi/docusign/detail/${doc.id}/file`, { params: { type }, responseType: 'blob' });
      tampilkanBerkas(tab, URL.createObjectURL(res.data), `docusign-${doc.id}.pdf`);
    } catch (e) {
      tutupTab(tab);
      throw e;
    }
  };

  if (creating) {
    return (
      <DocusignForm
        onCancel={() => setCreating(false)}
        onDone={(text) => {
          setCreating(false);
          setMsg({ color: 'success', text });
          load();
        }}
      />
    );
  }

  return (
    <>
      {msg && (
        <Alert color={msg.color} toggle={() => setMsg(null)}>
          {msg.text}
        </Alert>
      )}
      <PopupConfirmation
        isOpen={cancelId !== null}
        loading={cancelling}
        handleConfirm={confirmCancel}
        toggle={() => setCancelId(null)}
        title="Batalkan Dokumen"
        message="Batalkan dokumen ini?"
        btnType="btn-danger"
      />
      <div className="mb-2">
        <Button color="primary" onClick={() => setCreating(true)}>
          + Dokumen Baru
        </Button>
      </div>
      {!docs.length ? (
        <p className="text-center text-muted my-4">Belum ada dokumen</p>
      ) : (
      <Table responsive hover className="tabel-kartu">
        <thead>
          <tr>
            <th>Judul</th>
            <th>Penanda tangan</th>
            <th>Status</th>
            <th>Dibuat</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {docs.map((d) => (
            <tr key={d.id}>
              <td data-label="Judul">{d.title}</td>
              <td data-label="Penanda tangan">
                {d.signers.map((s) => (
                  <div key={s.id}>
                    {s.status === 'signed' ? '✅' : '⏳'} {d.sign_mode === 'sequential' && <b>{s.sign_order}. </b>}
                    {s.name} <small className="text-muted">({s.position} - {s.email})</small>
                    {s.status === 'pending' && d.status === 'pending' && (
                      <>
                        {' '}
                        {s.notified_at ? (
                          <Badge color="success" pill title={dayjs(s.notified_at).format('DD-MM-YYYY HH:mm:ss')}>
                            Email terkirim {dayjs(s.notified_at).format('DD-MM HH:mm')}
                          </Badge>
                        ) : d.signers.some((x) => x.sign_order < s.sign_order && x.status !== 'signed') ? (
                          <Badge color="secondary" pill>Menunggu giliran</Badge>
                        ) : gaveUp ? (
                          <Badge color="danger" pill>Email belum terkirim</Badge>
                        ) : (
                          <Badge color="warning" pill>Mengirim email…</Badge>
                        )}
                      </>
                    )}
                    {s.status === 'pending' && d.status === 'pending' && (
                      <Button
                        size="sm"
                        color="link"
                        onClick={() => act(() => api.post(`dapi/docusign/detail/${d.id}/resend/${s.id}`))}
                      >
                        Kirim ulang
                      </Button>
                    )}
                  </div>
                ))}
              </td>
              <td data-label="Status">
                <Badge color={STATUS[d.status].color}>{STATUS[d.status].label}</Badge>
              </td>
              <td data-label="Dibuat">{dayjs(d.created_at).format('DD-MM-YYYY HH:mm')}</td>
              <td className="text-nowrap kolom-aksi">
                <Button size="sm" outline onClick={() => download(d, 'signed')}>
                  Lihat
                </Button>{' '}
                {d.status === 'pending' && (
                  <Button
                    size="sm"
                    color="danger"
                    outline
                    onClick={() => setCancelId(d.id)}
                  >
                    Batalkan
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      )}
    </>
  );
};

export default Docusign;
