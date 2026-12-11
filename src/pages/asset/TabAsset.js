import React from 'react';
import { Card } from 'reactstrap';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';

// Bilah tab menu Aset untuk halaman di luar daftar (mis. Detail Aset), supaya tab tetap tampil.
// Mengeklik tab membawa kembali ke daftar aset pada tab tersebut.
const TabAsset = () => {
  const { auth } = useAuth();
  const navigate = useNavigate();
  const isPic = auth?.user.roles.includes('PicAsset');
  const tab = [
    ['0', 'Dashboard'],
    isPic && ['1', 'Semua Aset'],
    ['2', 'Aset dalam Pengelolaan Saya'],
    ['3', 'Pengajuan Servis'],
    isPic && ['4', 'Stock Opname'],
    ['5', 'Denah Kantor'],
    isPic && ['6', 'Arsip'],
  ].filter(Boolean);

  const pilih = (e, nilai) => {
    localStorage.setItem('page', nilai);
    navigate('/asset', { state: { tab: nilai } });
  };

  return (
    <Card className="mt-3 mb-4">
      <Tabs value={false} onChange={pilih} variant="scrollable" scrollButtons="auto" aria-label="Menu aset">
        {tab.map(([nilai, label]) => (
          <Tab key={nilai} value={nilai} label={<strong>{label}</strong>} />
        ))}
      </Tabs>
    </Card>
  );
};

export default TabAsset;
