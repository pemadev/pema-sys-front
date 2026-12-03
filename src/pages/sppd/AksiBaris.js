import React from 'react';
import PropTypes from 'prop-types';
import MaterialIcon from '@material/react-material-icon';
import { Button, DropdownItem, DropdownMenu, DropdownToggle, UncontrolledDropdown } from 'reactstrap';
import './PanelEkstend.css';

// Action per baris untuk AdminSPPD: aksi pertama menjadi tombol utama, sisanya masuk menu "Action".
// aksi: [{ label, warna, ikon, jalan, pisah? }]
const AksiBaris = ({ aksi, semuaDiMenu, ketUtama, labelLain, seragam }) => {
  // semuaDiMenu: tanpa tombol utama, seluruh aksi masuk ke menu Action
  const [utama, ...sisa] = aksi;
  const lain = semuaDiMenu ? aksi : sisa;
  if (!utama) return null;

  return (
    <div className={`aksi-admin${ketUtama ? ' aksi-sama' : ''}${seragam ? ' aksi-seragam' : ''}`}>
      {semuaDiMenu ? null : (
        <Button size="sm" color={utama.warna} outline className={`aksi-utama${ketUtama ? ' aksi-dua-baris' : ''}`} onClick={utama.jalan} disabled={!!utama.nonaktif} title={utama.nonaktif || undefined}>
          <span className="aksi-judul-utama">
            {utama.ikon ? <MaterialIcon icon={utama.ikon} /> : null}
            {utama.label}
          </span>
          {ketUtama ? <small className="aksi-ket">{ketUtama}</small> : null}
        </Button>
      )}
      {lain.length > 0 ? (
        <UncontrolledDropdown>
          <DropdownToggle size="sm" color="light" className="aksi-lain" aria-label="Action lainnya">
            {labelLain || 'Action'} <MaterialIcon icon="expand_more" className="aksi-panah" />
          </DropdownToggle>
          <DropdownMenu end container="body" className="aksi-menu">
            <div className="aksi-judul">Pilih action</div>
            {lain.map((x) => (
              <React.Fragment key={x.label}>
                {x.pisah ? <DropdownItem divider /> : null}
                <DropdownItem onClick={x.jalan} disabled={!!x.nonaktif} title={x.nonaktif || undefined} className={`aksi-item aksi-${x.warna}`}>
                  <span className="aksi-ikon">
                    <MaterialIcon icon={x.ikon || 'chevron_right'} />
                  </span>
                  <span className="aksi-teks">{x.label}</span>
                </DropdownItem>
              </React.Fragment>
            ))}
          </DropdownMenu>
        </UncontrolledDropdown>
      ) : null}
    </div>
  );
};

AksiBaris.propTypes = {
  aksi: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string.isRequired,
      warna: PropTypes.string,
      ikon: PropTypes.string,
      jalan: PropTypes.func.isRequired,
      pisah: PropTypes.bool,
      nonaktif: PropTypes.string, // alasan aksi dimatikan (juga tampil sebagai tooltip)
    }),
  ).isRequired,
  semuaDiMenu: PropTypes.bool,
  ketUtama: PropTypes.string, // tulisan kecil di dalam tombol utama, di bawah labelnya
  labelLain: PropTypes.string, // nama tombol menu (default Action)
  seragam: PropTypes.bool, // tombol utama dan menu berukuran sama
};

export default AksiBaris;
