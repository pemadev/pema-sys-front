import { adalahAndroid, adalahIos } from './bukaDokumen';

// Pratinjau PDF dari data biner (dipanggil dari klik tombol). Android dan iOS: tab biasa / unduhan (jendela berukuran tidak didukung ponsel).
const newBlob = (val, filename) => {
  const blob = new Blob([val], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  if (adalahAndroid()) {
    const a = document.createElement('a');
    a.href = url;
    a.download = /\.pdf$/i.test(filename || '') ? filename : `${filename || 'dokumen'}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } else if (adalahIos()) {
    window.open(url, '_blank');
  } else {
    window.open(
      url,
      filename || 'document',
      'height=500,width=800,left=50,top=50,resizable=yes,scrollbars=yes,toolbar=yes,menubar=no,location=no,directories=no, status=yes',
    );
  }
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
};

export default newBlob;
