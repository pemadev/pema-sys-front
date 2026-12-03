import React from 'react';
import PropTypes from 'prop-types';
import { OPSI_TIKET, OPSI_HOTEL, OPSI_TRANSPORT } from './opsiSppd';
import './PilihanLayanan.css';

// satu kelompok pilihan (radio): judul, deretan opsi, dan keterangan opsi yang dipilih
const Kelompok = ({ id, judul, opsi, nilai, ubah }) => (
  <fieldset className="pl-kelompok">
    <legend className="pl-judul">{judul}</legend>
    <div className="pl-opsi" role="radiogroup" aria-label={judul}>
      {opsi.map((o) => {
        const aktif = nilai === o.key;

        return (
          <label key={o.key} className={`pl-pilihan${aktif ? ' aktif' : ''}`} htmlFor={`${id}-${o.key}`}>
            <input id={`${id}-${o.key}`} type="radio" name={id} checked={aktif} onChange={() => ubah(o.key)} />
            <span className="pl-tanda" aria-hidden="true" />
            <span className="pl-teks">{o.label}</span>
          </label>
        );
      })}
    </div>
    <p className="pl-ket">{opsi.find((o) => o.key === nilai)?.ket}</p>
  </fieldset>
);
Kelompok.propTypes = {
  id: PropTypes.string.isRequired,
  judul: PropTypes.string.isRequired,
  opsi: PropTypes.array.isRequired,
  nilai: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  ubah: PropTypes.func.isRequired,
};

// Pilihan layanan perjalanan per tujuan (form Pengajuan dan EditSppd): pemesanan tiket, hotel, dan transportasi lokal
const PilihanLayanan = ({ perluTiket, setPerluTiket, hotelOleh, setHotelOleh, transportLokal, setTransportLokal }) => (
  <div className="pl-panel">
    <Kelompok id="pl-tiket" judul="Pemesanan tiket" opsi={OPSI_TIKET} nilai={perluTiket} ubah={setPerluTiket} />
    <Kelompok id="pl-hotel" judul="Akomodasi (hotel)" opsi={OPSI_HOTEL} nilai={hotelOleh} ubah={setHotelOleh} />
    <Kelompok id="pl-transport" judul="Transportasi lokal" opsi={OPSI_TRANSPORT} nilai={transportLokal} ubah={setTransportLokal} />
  </div>
);
PilihanLayanan.propTypes = {
  perluTiket: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  setPerluTiket: PropTypes.func.isRequired,
  hotelOleh: PropTypes.string,
  setHotelOleh: PropTypes.func.isRequired,
  transportLokal: PropTypes.string,
  setTransportLokal: PropTypes.func.isRequired,
};

export default PilihanLayanan;
