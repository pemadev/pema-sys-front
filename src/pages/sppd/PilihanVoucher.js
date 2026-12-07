import React, { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import PropTypes from 'prop-types';
import { Alert, Button, FormGroup, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader, Spinner } from 'reactstrap';
import useAxios from '../../hooks/useAxios';
import { PILIHAN_CHEQUE_GIRO, hitungKurs } from './dokumenKeuangan';

const fmt = (n, d = 2) => Number(n || 0).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });

// Dialog sebelum download voucher: pilih Petugas Transaksi (staf dan supervisor keuangan), tanggal voucher, dan Cheque / Giro.
// SPPD luar negeri: kurs tengah BI ((jual + beli) / 2) diambil untuk tanggal voucher yang dipilih dan dipakai menghitung uang muka dari USD.
const PilihanVoucher = ({ data, unit, ringkasan, onTutup, onUnduh, proses }) => {
  const api = useAxios();
  const daftar = data?.petugas || [];
  const luarNegeri = !!ringkasan?.luarNegeri && !unit;
  const [petugas, setPetugas] = useState('');
  const [chequeGiro, setChequeGiro] = useState(PILIHAN_CHEQUE_GIRO[0]);
  const [nomorCheque, setNomorCheque] = useState('');
  const [tanggal, setTanggal] = useState(dayjs().format('YYYY-MM-DD'));
  const [kurs, setKurs] = useState(null);
  const [memuatKurs, setMemuatKurs] = useState(false);
  const [galatKurs, setGalatKurs] = useState('');

  // bawaan: pengguna yang mengunduh bila ia staf/supervisor keuangan, jika tidak harus memilih
  useEffect(() => {
    if (!data) return;
    const sendiri = daftar.find((x) => x.employe_id === data.pencetak?.employe_id);
    setPetugas(sendiri ? sendiri.nama : '');
    setChequeGiro(PILIHAN_CHEQUE_GIRO[0]);
    setNomorCheque('');
    // tanggal bawaan: hari ini; bila Keuangan sudah pernah mengunduh voucher SPPD ini, tanggal terakhir yang mereka set
    setTanggal(data.kurs_voucher?.tanggal || dayjs().format('YYYY-MM-DD'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // kurs BI menurut tanggal voucher (jeda singkat agar tidak memanggil BI di setiap ketikan; hasil di-cache server per tanggal)
  useEffect(() => {
    if (!data || !luarNegeri || !tanggal) return undefined;
    let batal = false;
    setKurs(null);
    setGalatKurs('');
    setMemuatKurs(true);
    const t = setTimeout(() => {
      api
        .get(`dapi/sppd/kurs?tanggal=${tanggal}`, { timeout: 420000 })
        .then((res) => {
          if (!batal) setKurs(res.data.data);
        })
        .catch((err) => {
          if (!batal) setGalatKurs(err?.response?.data?.message || 'Kurs BI tidak dapat diambil. Coba lagi.');
        })
        .finally(() => {
          if (!batal) setMemuatKurs(false);
        });
    }, 600);

    return () => {
      batal = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, luarNegeri, tanggal]);

  const hk = luarNegeri ? hitungKurs(ringkasan, kurs) : null;
  const siap = !!petugas && (!luarNegeri || (!!kurs && !memuatKurs));

  return (
    <Modal isOpen={!!data} toggle={proses ? undefined : onTutup} centered>
      <ModalHeader toggle={proses ? undefined : onTutup}>Download Voucher{unit ? ` - Termin ${unit.no}` : ''}</ModalHeader>
      <ModalBody>
        <FormGroup>
          <Label for="pv-petugas">Petugas Transaksi</Label>
          <Input id="pv-petugas" type="select" value={petugas} onChange={(e) => setPetugas(e.target.value)}>
            <option value="">- pilih petugas -</option>
            {daftar.map((x) => (
              <option key={x.employe_id} value={x.nama}>
                {x.nama} ({x.jabatan})
              </option>
            ))}
          </Input>
        </FormGroup>
        <FormGroup>
          <Label for="pv-tanggal">Tanggal Voucher</Label>
          <Input id="pv-tanggal" type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          <small className="text-muted">
            Tampil di kanan atas voucher. Bawaan: hari ini{data?.kurs_voucher ? ', atau tanggal terakhir yang Anda set pada voucher ini' : ''}.
            {luarNegeri ? ' Kurs BI untuk SPPD luar negeri mengikuti tanggal ini dan dicatat pada SPPD.' : ''}
          </small>
        </FormGroup>
        {luarNegeri ? (
          <Alert color={galatKurs ? 'danger' : 'info'} className="py-2 mb-3">
            <strong>Uang muka luar negeri (USD {fmt(ringkasan.luarNegeri.usd)})</strong>
            {memuatKurs ? (
              <div className="mt-1">
                <Spinner size="sm" /> Mengambil kurs transaksi BI untuk {dayjs(tanggal).format('DD/MM/YYYY')}... (pertama kali bisa sampai 1-2 menit)
              </div>
            ) : null}
            {galatKurs ? <div className="mt-1">{galatKurs}</div> : null}
            {kurs && !memuatKurs ? (
              <div className="mt-1" style={{ fontSize: '0.85rem' }}>
                Kurs BI {dayjs(kurs.tanggal_kurs).format('DD/MM/YYYY')}
                {kurs.cadangan ? ` (kurs tersimpan, BI tidak dapat dihubungi${kurs.alasan ? `: ${kurs.alasan}` : ''})` : ''}: jual Rp {fmt(kurs.jual)}, beli Rp {fmt(kurs.beli)}, tengah Rp {fmt(kurs.tengah)}
                <br />
                Uang muka = USD {fmt(ringkasan.luarNegeri.usd)} x Rp {fmt(kurs.tengah)}
                {hk && hk.dalamNegeri > 0 ? ` + Rp ${fmt(hk.dalamNegeri, 0)} (hotel / dalam negeri)` : ''} = <strong>Rp {fmt(hk?.total, 0)}</strong>
              </div>
            ) : null}
          </Alert>
        ) : null}
        <FormGroup className="mb-0">
          <Label className="d-block">Cheque / Giro</Label>
          {PILIHAN_CHEQUE_GIRO.map((p) => (
            <FormGroup check inline key={p}>
              <Input id={`pv-cek-${p}`} type="radio" name="pv-cek" checked={chequeGiro === p} onChange={() => setChequeGiro(p)} />
              <Label check for={`pv-cek-${p}`}>
                {p}
              </Label>
            </FormGroup>
          ))}
          {chequeGiro === 'Cheque' ? (
            <div className="mt-2">
              <Label for="pv-nomor-cheque" className="mb-1">
                Nomor Cheque
              </Label>
              <Input
                id="pv-nomor-cheque"
                type="text"
                value={nomorCheque}
                onChange={(e) => setNomorCheque(e.target.value)}
                placeholder="Contoh: CH 123456"
                maxLength={60}
              />
              <small className="text-muted">Tercetak di voucher sebagai &quot;Cheque (nomor)&quot;. Kosongkan bila belum ada nomornya.</small>
            </div>
          ) : null}
        </FormGroup>
      </ModalBody>
      <ModalFooter>
        <Button color="secondary" outline onClick={onTutup} disabled={proses}>
          Batal
        </Button>
        <Button color="primary" onClick={() => onUnduh({ petugas, chequeGiro, nomorCheque, tanggal, kurs: luarNegeri ? kurs : null })} disabled={proses || !siap}>
          {proses ? 'Menyiapkan...' : 'Download'}
        </Button>
      </ModalFooter>
    </Modal>
  );
};

PilihanVoucher.propTypes = {
  data: PropTypes.object,
  unit: PropTypes.object,
  ringkasan: PropTypes.object,
  onTutup: PropTypes.func.isRequired,
  onUnduh: PropTypes.func.isRequired,
  proses: PropTypes.bool,
};
PilihanVoucher.defaultProps = { data: null, unit: null, ringkasan: null, proses: false };

export default PilihanVoucher;
