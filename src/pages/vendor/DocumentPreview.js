import React from 'react';
import { useLocation } from 'react-router-dom';
import { tanpaPratinjauPdf } from '../../utils/bukaDokumen';

const DocumentPreview = () => {
  const { search } = useLocation();
  // const useQuery = () => new URLSearchParams(useLocation().search);

  // const query = useQuery();

  // console.log(query.get('doc'));

  return (
    <div style={{ height: '98vh' }}>
      {tanpaPratinjauPdf() ? (
        <div className="p-4 text-center">
          <p>Pratinjau dokumen tidak dapat ditampilkan di perangkat ini.</p>
          <a className="btn btn-primary" href={`data:application/pdf;base64,${search.split('=')[2]}`} download="dokumen.pdf">
            Unduh dokumen
          </a>
        </div>
      ) : (
        <embed src={`data:application/pdf;base64,${search.split('=')[2]}`} className="w-100 h-100" />
      )}
    </div>
  );
};

export default DocumentPreview;
