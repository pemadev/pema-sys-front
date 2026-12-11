import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import Chart from 'react-apexcharts';
import { Badge, Card, CardBody, Col, Row, Table } from 'reactstrap';
import { useNavigate } from 'react-router-dom';
import useAxios from '../../hooks/useAxios';
import rupiah from '../../utils/rupiah';
import { WARNA_STATUS, LABEL_STATUS } from './statusAsset';

const angka = (n) => Number(n || 0).toLocaleString('id-ID');
const tgl = (t) => (t ? new Date(t).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
const LABEL_SERVIS = { submit: 'Diajukan', progress: 'Diproses' };
const WARNA_SERVIS = { submit: 'warning', progress: 'info' };
const BIRU = '#1e5fb0';

// nilai rupiah ringkas (mis. "Rp 2,57 miliar"); nilai lengkap ditampilkan di keterangan
const rupiahRingkas = (n) => {
  const v = Number(n) || 0;
  const satuan = [
    [1e12, 'triliun'],
    [1e9, 'miliar'],
    [1e6, 'juta'],
  ].find(([batas]) => Math.abs(v) >= batas);
  if (!satuan) return rupiah(v);

  return `Rp ${(v / satuan[0]).toLocaleString('id-ID', { maximumFractionDigits: 2 })} ${satuan[1]}`;
};

const Indikator = ({ judul, nilai, catatan, peringatan }) => (
  <div className="aset-indikator">
    <div className="aset-indikator-judul">{judul}</div>
    <div className={`aset-indikator-nilai${peringatan ? ' text-danger' : ''}`}>{nilai}</div>
    <div className="aset-indikator-catatan">{catatan}</div>
  </div>
);
Indikator.propTypes = { judul: PropTypes.string.isRequired, nilai: PropTypes.node.isRequired, catatan: PropTypes.node, peringatan: PropTypes.bool };
Indikator.defaultProps = { catatan: ' ', peringatan: false };

const Bagian = ({ judul, children }) => (
  <Card className="h-100 mb-0">
    <CardBody>
      <h6 className="mb-3">{judul}</h6>
      {children}
    </CardBody>
  </Card>
);
Bagian.propTypes = { judul: PropTypes.string.isRequired, children: PropTypes.node.isRequired };

// Dashboard aset: PIC Aset melihat seluruh aset; karyawan lain hanya aset dan pengajuan servis miliknya.
const DashboardAset = ({ pindahTab }) => {
  const api = useAxios();
  const navigate = useNavigate();
  const [d, setD] = useState(null);
  const [galat, setGalat] = useState('');

  useEffect(() => {
    api
      .get('dapi/inven/dashboard')
      .then((res) => setD(res.data.data))
      .catch((err) => setGalat(err?.response?.data?.message || err.message));
  }, []);

  if (galat) return <div className="text-danger">{galat}</div>;
  if (!d) return <div className="text-muted">Memuat data . . .</div>;

  const semua = d.mode === 'semua';
  const r = d.ringkasan;
  const sv = d.servis;
  const dasar = { toolbar: { show: false }, fontFamily: 'inherit', animations: { enabled: false } };

  const donat = {
    chart: dasar,
    labels: ['Baik', 'Rusak', 'Hilang'],
    colors: [BIRU, '#e0a526', '#c0392b'],
    legend: { position: 'bottom' },
    dataLabels: { enabled: false },
    plotOptions: { pie: { donut: { size: '65%', labels: { show: true, total: { show: true, label: 'Aset', formatter: () => angka(r.aset) } } } } },
    stroke: { width: 1 },
  };
  const batangJenis = {
    chart: dasar,
    plotOptions: { bar: { horizontal: true, barHeight: '55%' } },
    colors: [BIRU],
    dataLabels: { enabled: true },
    xaxis: { categories: d.per_jenis.map((j) => j.nama), labels: { show: false } },
    grid: { show: false },
  };
  const kolomTahun = {
    chart: dasar,
    plotOptions: { bar: { columnWidth: '55%' } },
    colors: [BIRU],
    dataLabels: { enabled: false },
    xaxis: { categories: d.per_tahun.map((t) => String(t.tahun)) },
    yaxis: { labels: { formatter: (v) => Math.round(v) } },
    grid: { strokeDashArray: 3 },
  };
  const grafikServis = {
    chart: dasar,
    stroke: { width: [0, 2] },
    colors: [BIRU, '#6b7280'],
    dataLabels: { enabled: false },
    plotOptions: { bar: { columnWidth: '50%' } },
    xaxis: { categories: sv.per_bulan.map((b) => b.bulan) },
    yaxis: [
      { title: { text: 'Pengajuan' }, labels: { formatter: (v) => Math.round(v) } },
      { opposite: true, title: { text: 'Biaya (juta Rp)' }, labels: { formatter: (v) => (v / 1e6).toFixed(1) } },
    ],
    legend: { position: 'bottom' },
    grid: { strokeDashArray: 3 },
    tooltip: { y: { formatter: (v, { seriesIndex }) => (seriesIndex === 1 ? rupiah(v) : `${v} pengajuan`) } },
  };

  return (
    <>
      <Card className="mb-3">
        <CardBody>
          <div className="d-flex flex-wrap justify-content-between align-items-baseline mb-3">
            <h5 className="mb-0">Ringkasan Aset</h5>
            <span className="text-muted small">
              {semua ? 'Seluruh aset perusahaan' : 'Aset yang menjadi tanggung jawab Anda'} · per {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
          </div>
          <div className="aset-indikator-baris">
            <Indikator judul={semua ? 'Jumlah Aset' : 'Aset Dikelola'} nilai={angka(r.aset)} catatan={`${angka(r.unit)} unit terdaftar`} />
            <Indikator judul="Nilai Perolehan" nilai={rupiahRingkas(r.nilai)} catatan={rupiah(r.nilai)} />
            <Indikator
              judul="Aset Bermasalah"
              nilai={angka(r.kondisi.rusak + r.kondisi.hilang)}
              catatan={r.kondisi.rusak + r.kondisi.hilang ? `${angka(r.kondisi.rusak)} rusak, ${angka(r.kondisi.hilang)} hilang` : 'Tidak ada aset rusak atau hilang'}
              peringatan={r.kondisi.rusak + r.kondisi.hilang > 0}
            />
            <Indikator
              judul="Servis Berjalan"
              nilai={angka(sv.hitung.submit + sv.hitung.progress)}
              catatan={sv.hitung.submit + sv.hitung.progress ? `${angka(sv.hitung.submit)} menunggu, ${angka(sv.hitung.progress)} diproses` : 'Tidak ada servis berjalan'}
            />
            <Indikator judul={`Biaya Servis ${sv.tahun}`} nilai={rupiahRingkas(sv.biaya_tahun_ini)} catatan={`${angka(sv.hitung.done)} servis selesai · ${rupiah(sv.biaya_tahun_ini)}`} />
          </div>
        </CardBody>
      </Card>

      <Row className="g-3 mb-3">
        <Col lg={4}>
          <Bagian judul="Kondisi Aset">
            <Chart type="donut" height={240} series={[r.kondisi.baik, r.kondisi.rusak, r.kondisi.hilang]} options={donat} />
          </Bagian>
        </Col>
        <Col lg={8}>
          <Bagian judul="Aset per Jenis">
            {d.per_jenis.length ? (
              <Chart type="bar" height={Math.max(170, d.per_jenis.length * 44)} series={[{ name: 'Aset', data: d.per_jenis.map((j) => j.jumlah) }]} options={batangJenis} />
            ) : (
              <div className="text-muted">Belum ada data.</div>
            )}
          </Bagian>
        </Col>
      </Row>

      <Row className="g-3 mb-3">
        <Col lg={6}>
          <Bagian judul="Aset Diperoleh per Tahun">
            <Chart type="bar" height={240} series={[{ name: 'Aset', data: d.per_tahun.map((t) => t.jumlah) }]} options={kolomTahun} />
          </Bagian>
        </Col>
        <Col lg={6}>
          <Bagian judul={`Pengajuan dan Biaya Servis ${sv.tahun}`}>
            <Chart
              type="line"
              height={240}
              series={[
                { name: 'Pengajuan', type: 'column', data: sv.per_bulan.map((b) => b.pengajuan) },
                { name: 'Biaya', type: 'line', data: sv.per_bulan.map((b) => b.biaya) },
              ]}
              options={grafikServis}
            />
          </Bagian>
        </Col>
      </Row>

      <Row className="g-3 mb-3">
        <Col lg={6}>
          <Bagian judul="Servis yang Belum Selesai">
            {sv.aktif.length === 0 ? (
              <div className="text-muted">Tidak ada servis yang berjalan.</div>
            ) : (
              <Table size="sm" responsive className="mb-0">
                <thead>
                  <tr>
                    <th>Aset</th>
                    <th>Keluhan</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {sv.aktif.map((s) => (
                    <tr key={s.id}>
                      <td>
                        {s.name}
                        <div className="text-muted small">{s.asset_number}</div>
                      </td>
                      <td>{s.complaint}</td>
                      <td>
                        <Badge color={WARNA_SERVIS[s.status]}>{LABEL_SERVIS[s.status]}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
            <button type="button" className="btn btn-link p-0 mt-2" onClick={() => pindahTab('3')}>
              Buka pengajuan servis
            </button>
          </Bagian>
        </Col>
        <Col lg={6}>
          <Bagian judul="Aset Rusak atau Hilang">
            {d.bermasalah.length === 0 ? (
              <div className="text-muted">Semua aset dalam kondisi baik.</div>
            ) : (
              <Table size="sm" responsive hover className="mb-0">
                <thead>
                  <tr>
                    <th>Aset</th>
                    <th>Catatan</th>
                    <th>Kondisi</th>
                  </tr>
                </thead>
                <tbody>
                  {d.bermasalah.map((a) => (
                    <tr key={a.id} role="link" style={{ cursor: 'pointer' }} onClick={() => navigate(`/asset/${a.id}`)}>
                      <td>
                        {a.name}
                        <div className="text-muted small">{a.asset_number}</div>
                      </td>
                      <td>{a.catatan}</td>
                      <td>
                        <Badge color={WARNA_STATUS[a.status] || 'secondary'}>{LABEL_STATUS[a.status] || a.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Bagian>
        </Col>
      </Row>

      {semua && (
        <Row className="g-3">
          <Col lg={4}>
            <Bagian judul="Lokasi dan Denah">
              <Table size="sm" borderless className="mb-0">
                <tbody>
                  <tr>
                    <td>Di kantor</td>
                    <td className="text-end">{angka(d.lokasi.kantor)}</td>
                  </tr>
                  <tr>
                    <td>Melekat pada orang</td>
                    <td className="text-end">{angka(d.lokasi.orang)}</td>
                  </tr>
                  <tr>
                    <td>Unit sudah ditandai di denah</td>
                    <td className="text-end">{angka(d.lokasi.unit_ditandai_denah)}</td>
                  </tr>
                  <tr>
                    <td>Aset kantor belum ditandai</td>
                    <td className="text-end">{angka(d.perlu_tindakan.kantor_belum_ditandai)}</td>
                  </tr>
                  <tr>
                    <td>Aset tanpa penanggung jawab</td>
                    <td className="text-end">{angka(d.perlu_tindakan.tanpa_penanggung_jawab)}</td>
                  </tr>
                </tbody>
              </Table>
            </Bagian>
          </Col>
          <Col lg={4}>
            <Bagian judul="Stock Opname Terakhir">
              {d.opname ? (
                <>
                  <div>{d.opname.nama}</div>
                  <div className="text-muted small mb-2">
                    {d.opname.status === 'open' ? 'Sedang berjalan' : 'Selesai'}, dibuat {tgl(d.opname.tanggal)}
                  </div>
                  <div className="progress" style={{ height: 6 }}>
                    <div className="progress-bar" style={{ width: `${Math.min(100, Math.round((d.opname.dicek / Math.max(1, d.opname.total_unit)) * 100))}%` }} />
                  </div>
                  <div className="small mt-1">
                    {angka(d.opname.dicek)} dari {angka(d.opname.total_unit)} unit diperiksa
                  </div>
                </>
              ) : (
                <div className="text-muted">Belum pernah dilakukan stock opname.</div>
              )}
              <button type="button" className="btn btn-link p-0 mt-2" onClick={() => pindahTab('4')}>
                Buka stock opname
              </button>
            </Bagian>
          </Col>
          <Col lg={4}>
            <Bagian judul="Aktivitas Terbaru">
              <Table size="sm" borderless responsive className="mb-0">
                <tbody>
                  {d.aktivitas.map((a) => (
                    <tr key={`${a.asset_id}-${a.waktu}-${a.aktivitas}`}>
                      <td>
                        <div>{a.aktivitas}</div>
                        <div className="text-muted small">
                          {a.aset}, {a.oleh}, {tgl(a.waktu)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Bagian>
          </Col>
        </Row>
      )}
    </>
  );
};

DashboardAset.propTypes = { pindahTab: PropTypes.func.isRequired };

export default DashboardAset;
