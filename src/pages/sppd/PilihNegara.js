import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Autocomplete from '@mui/material/Autocomplete';
import useAxios from '../../hooks/useAxios';

// Negara tujuan perjalanan dinas luar negeri (dikelompokkan per benua), tampil hanya bila kategori yang dipilih "Luar Negeri".
// Tarif uang harian (USD) mengikuti negara dan golongan pelaksana; uang muka dibayar 100% dengan kurs BI saat voucher dicetak.
let cacheNegara = null;

export const adalahLuarNegeri = (kategoris, idKategori) =>
  (kategoris || []).some((k) => String(k.id) === String(idKategori) && k.categori_sppd === 'Luar Negeri');

const PilihNegara = ({ kategoris, kategori, value, onChange }) => {
  const api = useAxios();
  const [daftar, setDaftar] = useState(cacheNegara || []);
  const tampil = adalahLuarNegeri(kategoris, kategori);

  useEffect(() => {
    if (!tampil || cacheNegara) return;
    api
      .get('dapi/sppd/static/negara')
      .then((res) => {
        cacheNegara = res.data.data || [];
        setDaftar(cacheNegara);
      })
      .catch(() => setDaftar([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tampil]);

  if (!tampil) return null;
  const terpilih = daftar.find((n) => n.id === Number(value)) || null;

  return (
    <Box className="mb-3">
      <Autocomplete
        options={daftar}
        value={terpilih}
        groupBy={(n) => n.benua}
        getOptionLabel={(n) => n.negara}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        onChange={(e, n) => onChange(n ? n.id : '')}
        noOptionsText="Negara tidak ditemukan"
        renderInput={(params) => <TextField {...params} label="Negara Tujuan" helperText="Dipilih berdasarkan benua. Menentukan tarif uang harian (USD) perjalanan dinas." />}
      />
    </Box>
  );
};

PilihNegara.propTypes = {
  kategoris: PropTypes.array,
  kategori: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired,
};
PilihNegara.defaultProps = { kategoris: [], kategori: '', value: '' };

export default PilihNegara;
