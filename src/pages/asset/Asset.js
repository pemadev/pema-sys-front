import React, { useEffect, useState} from 'react';
import { Card, CardBody } from 'reactstrap';
import Tab from '@mui/material/Tab';
import Badge from '@mui/material/Badge';
import TabContext from '@mui/lab/TabContext';
import TabList from '@mui/lab/TabList';
import TabPanel from '@mui/lab/TabPanel';

import { useLocation } from "react-router-dom";
import useAxios from '../../hooks/useAxios';
import useAuth from '../../hooks/useAuth';
import NewAsset from './NewAsset';
import AssetOnMe from './AssetOnMe';
import ListAsset from './ListAsset';
import Request from './Request';
import ImportAsset from './ImportAsset';
import StockOpname from './StockOpname';
import DenahKantor from './DenahKantor';
import ArsipAsset from './ArsipAsset';
import DashboardAset from './DashboardAset';


const Asset = () => {
  const { auth } = useAuth();
  const { hash, state } = useLocation();
  const isPic = auth?.user.roles.includes('PicAsset');
  // Tab 0 (Dashboard) selalu pertama dan menjadi tampilan awal. Tab dari halaman detail dikirim lewat state navigasi.
  // Tab 1 (Semua Aset), 4 (Stock Opname), dan 6 (Arsip) hanya untuk PicAsset
  const tabPic = ['1', '4', '6'];
  const tabAwal = state?.tab;
  const [value, setValue] = useState(
    tabAwal && ['0', '1', '2', '3', '4', '5', '6'].includes(tabAwal) && (!tabPic.includes(tabAwal) || isPic) ? tabAwal : '0',
  );
  const [onMe, setOnMe] = useState();

  const api = useAxios();
  const [listAsset, setListAsset] = useState();
  const [loadingList, setLoadingList] = useState(false);
  const [reqser, setReqser] = useState();

 

  const handleChange = (event, newValue) => {
    setValue(newValue);
    localStorage.setItem('page', newValue);
  };

  useEffect(() => {
    if (hash === '#request') {
      setValue('3')
    } else if (hash === '#all') {
      setValue('1')
    } else if (hash === '#me') {
      setValue('2')
    } else if (hash === '#opname' && isPic) {
      setValue('4')
    }
  }, [hash]);


  const getData = () => {
    if (value === '1') {
      setLoadingList(true);
      api
        .get(`dapi/inven`)
        .then((res) => {
          setListAsset(res.data.data);
        })
        .finally(() => setLoadingList(false));
    }else if(value === '2'){
      api.get(`dapi/inv/onme`).then((res) => {
        setOnMe(res.data.data);
      })
    }
      api.get(`dapi/inv/getrservice`).then((res) => {
        setReqser(res.data.data);
      })
    
  }

  useEffect(() => {
    getData();
  }, [value]);

 
  
  return (
    <>
      <TabContext value={value} >
        <Card className="mb-1" >
          <TabList onChange={handleChange} aria-label="lab API tabs example" vertical="sm" variant="scrollable"
            scrollButtons="auto">
            <Tab label={<strong>Dashboard</strong>} value="0" />
            {auth?.user.roles.includes('PicAsset') ? (
              <Tab
                label={
                  <Badge
                    badgeContent={0}
                    anchorOrigin={{
                      vertical: 'top',
                      horizontal: 'right',
                    }}
                    color="primary"
                  >
                    <strong>Semua Aset</strong>
                  </Badge>
                }
                value="1"
              />
            ) : (
              ''
            )}

            <Tab
              label={
                <Badge
                  badgeContent={0}
                  anchorOrigin={{
                    vertical: 'top',
                    horizontal: 'right',
                  }}
                  color="primary"
                >
                  <strong>Aset dalam Pengelolaan Saya</strong>
                </Badge>
              }
              value="2"
            />

            <Tab
              label={
                <Badge
                  badgeContent={reqser?.filter((item) => item.status === 'submit')?.length}
                  anchorOrigin={{
                    vertical: 'top',
                    horizontal: 'right',
                  }}
                  color="warning"
                >
                  <strong>Pengajuan Servis</strong>
                </Badge>
              }
              value="3"
            />

            {isPic ? <Tab label={<strong>Stock Opname</strong>} value="4" /> : ''}
            <Tab label={<strong>Denah Kantor</strong>} value="5" />
            {isPic ? <Tab label={<strong>Arsip</strong>} value="6" /> : ''}
          </TabList>
        </Card>

        <TabPanel value="0" className="ps-0 pe-0">
          <DashboardAset pindahTab={(t) => handleChange(null, t)} />
        </TabPanel>

        {auth?.user.roles.includes('PicAsset') ? (
          <TabPanel value="1" className="ps-0 pe-0">
            <Card>
              <CardBody>
                <ListAsset
                  listAsset={listAsset}
                  loading={loadingList && !listAsset}
                  refetch={getData}
                  aksiUtama={
                    <>
                      <ImportAsset refetch={getData} />
                      <NewAsset refetch={getData} />
                    </>
                  }
                />
              </CardBody>
            </Card>
          </TabPanel>
        ) : (
          ''
        )}

        <TabPanel value="2" className="ps-0 pe-0">
          <Card>
            <CardBody>
              <AssetOnMe onMe={onMe} handleChange={handleChange} refetch1={getData} refetch2={getData}/>
            </CardBody>
          </Card>
        </TabPanel>
        <TabPanel value="3" className="ps-0 pe-0">
          <Card>
            <CardBody>
              <Request refetch2={getData} />
            </CardBody>
          </Card>
        </TabPanel>
        {isPic ? (
          <TabPanel value="4" className="ps-0 pe-0">
            <Card>
              <CardBody>
                <StockOpname />
              </CardBody>
            </Card>
          </TabPanel>
        ) : (
          ''
        )}
        <TabPanel value="5" className="ps-0 pe-0">
          <Card>
            <CardBody>
              <DenahKantor />
            </CardBody>
          </Card>
        </TabPanel>
        {isPic ? (
          <TabPanel value="6" className="ps-0 pe-0">
            <Card>
              <CardBody>
                <ArsipAsset />
              </CardBody>
            </Card>
          </TabPanel>
        ) : (
          ''
        )}
      </TabContext>

      {/*  */}
    </>
  );
};

export default Asset;
