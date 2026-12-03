import React from 'react';
import PropTypes from 'prop-types';
import { Button } from 'reactstrap';
import { tanpaPratinjauPdf } from '../utils/bukaDokumen';

// Pratinjau PDF di dalam halaman. Android dan iOS (Safari) tidak menampilkan PDF di iframe/object (kosong atau hanya halaman pertama),
// jadi di perangkat itu ditampilkan tombol "Buka dokumen" yang membuka PDF langsung (ditekan pengguna, jadi tidak diblokir).
const PratinjauPdf = ({ src, tinggi, judul }) => {
  if (!src) return null;
  if (tanpaPratinjauPdf()) {
    return (
      <div className="text-center border rounded-3 p-4 bg-light" style={{ wordBreak: 'break-word' }}>
        <p className="mb-3">Pratinjau dokumen tidak dapat ditampilkan di perangkat ini. Buka dokumennya untuk membaca.</p>
        <Button color="primary" tag="a" href={src} target="_blank" rel="noopener noreferrer" download={`${judul || 'dokumen'}.pdf`}>
          Buka dokumen
        </Button>
      </div>
    );
  }

  return (
    <div style={{ height: tinggi }}>
      <iframe src={`${src}#toolbar=0&navpanes=0`} title={judul || 'Dokumen'} width="100%" height="100%" style={{ border: 'none' }} />
    </div>
  );
};

PratinjauPdf.propTypes = { src: PropTypes.string, tinggi: PropTypes.string, judul: PropTypes.string };
PratinjauPdf.defaultProps = { src: '', tinggi: '60vh', judul: 'Dokumen' };

export default PratinjauPdf;
