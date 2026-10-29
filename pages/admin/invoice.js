import LayoutAdmin from "../../components/layout/LayoutAdmin";
import { message, Button, Upload, Row, Col, Input } from 'antd';
import { InboxOutlined } from '@ant-design/icons';

import csv from "../../utils/csv";
import invoice from "../../utils/invoice";
import { useState } from "react";
import Loader from "../../components/elements/Loader";
import React from "react";

const { Dragger } = Upload;
const { Mutex } = require('async-mutex');

const UPSCSVHeaders = {
  shipperAcctNo: 1,
  invoiceDate: 4,
  invoiceNumber: 5,
  exportImport: 6,
  currency: 9,
  totalAmount: 10,
  shipDate: 11,
  shipmentNo: 13,
  trackingNo: 20,
  ref: 15,
  actualWeight: 26,
  billableWeight: 28,
  zone: 33,
  chargedType: 43,
  chargedTitle: 45,
  basicTierDiscount: 51,
  netCharges: 52,
  shipperContact: 66,
  shipperCompanyName: 67,
  from: 73,
  destination: 81,
}

const DHLCSVHeaders = {
  lineType: 0,
  billingAccount: 11,
  shipmentNo: 23,
  shipmentDate: 24,
  shipmentReference1: 27,
  product: 30,
  productName: 31,
  destination: 46,
  originCountryCode: 35,
  destCountryCode: 48,
  weightKg: 68,
  currency: 69,
  weightCharge: 76,
  otherCharge1Title: 78,
  otherCharge1Amount: 79,
  otherCharge2Title: 80,
  otherCharge2Amount: 81,
  discount1Title: 82,
  discount1Amount: 83,
  discount2Title: 84,
  discount2Amount: 85,
  discount3Title: 86,
  discount3Amount: 87,
}
for (let i = 1; i <= 9; i++) {
  const start = 90 + (i - 1) * 7;
  DHLCSVHeaders[`xc${i}Name`] = start + 1;
  DHLCSVHeaders[`xc${i}Charge`] = start + 2;
}

const FedExCSVHeaders = {
  billingAcctNo: 3,
  currency: 8,
  shipmentNo: 16,
  shipmentRef1: 18,
  shipmentRef2: 19,
  shipmentRef3: 20,
  shipDateRaw: 25,
  serviceCode: 27,
  serviceLabel: 29,
  actualWeight: 33,
  originCountry: 46,
  destinationCountry: 55,
  ratedWeight: 62,
  zoneCode: 64,
}
for (let i = 1; i <= 50; i++) {
  const start = 66 + (i - 1) * 2;
  FedExCSVHeaders[`chargeLabel${i}`] = start;
  FedExCSVHeaders[`chargeAmount${i}`] = start + 1;
}

function Invoice() {
  const [isLoading, setIsLoading] = useState(false)

  const [overrideShipmeAcct, setOverrideShipmeAcct] = useState("")
  const upsInvoiceCSVMap = React.useMemo(() => { return {} }, []);
  const dhlInvoiceCSVMap = React.useMemo(() => { return {} }, []);
  const fedexInvoiceCSVMap = React.useMemo(() => { return {} }, []);

  const upsInvoiceCSVMapMutex = React.useMemo(() => new Mutex(), []);
  const dhlInvoiceCSVMapMutex = React.useMemo(() => new Mutex(), []);
  const fedexInvoiceCSVMapMutex = React.useMemo(() => new Mutex(), []);

  const parseCSVFile = ({ file, headers, parser, store }) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          let recordList = csv.csvToJSON({
            csv: e.target.result,
            headers: { ...headers },
          });
          store[file.uid] = parser(recordList, store[file.uid] || {});
          resolve();
        } catch (err) {
          reject(`invalid CSV: ${err}`);
        }
      };
      reader.onerror = () => reject("failed to read file");
      reader.readAsText(file);
    });
  }

  const isCSVFile = (file) => {
    return file.type === 'text/csv' || file.name?.toLowerCase()?.endsWith('.csv');
  }

  const buildUploadProps = ({ name, parse, store, mutex }) => {
    return {
      name,
      multiple: true,
      accept: '.csv,.CSV',
      onChange(info) {
        const { status } = info.file;
        if (status === 'error') {
          message.error(`${info.file.name} file upload failed.`);
        }
      },
      onDrop() {
        // Trigger when files drop instead of clicking upload
      },
      beforeUpload: async (file) => {
        if (!isCSVFile(file)) {
          message.error(`${file.name} is not a CSV file`);
          return Upload.LIST_IGNORE;
        }

        let isSuccess = false
        let release = await mutex.acquire();
        try {
          await parse(file).then(() => {
            message.success(`${file.name} file uploaded successfully.`);
            isSuccess = true
          }).catch((msg) => {
            message.error(`${file.name} ${msg}`);
          })
        } finally {
          release();
        }

        return isSuccess ? false : Upload.LIST_IGNORE;
      },
      onRemove(file) {
        delete store[file.uid]
      }
    };
  }

  return (
    <>
      <LayoutAdmin
        // pageTitle="Dashboard"
        pageTitleSub={"Admin Panel"}
        pageClass={"admin"}
        parent={"Home"}
        child={"Dashboard"}
      >
        <div className="row">
          <div className="col-xxl-12 col-xl-12 col-lg-12">
            <div className="card">
              <div className="card-body">
                <h3 className="mb-3">Invoice Generation</h3>

                <hr className="dropdown-divider my-4" />

                <Row>
                  <Col span={24} offset={0}>
                    <h4 className="card-title mb-3">UPS CSV</h4>
                    <Dragger {...buildUploadProps({
                      name: 'ups_csv',
                      store: upsInvoiceCSVMap,
                      mutex: upsInvoiceCSVMapMutex,
                      parse: (file) => parseCSVFile({
                        file,
                        headers: UPSCSVHeaders,
                        parser: invoice.parseUPSRecordListToInvoiceMap,
                        store: upsInvoiceCSVMap,
                      }),
                    })}>
                      <p className="ant-upload-drag-icon">
                        <InboxOutlined />
                      </p>
                      <p className="ant-upload-text">Click or drag file to this area to upload</p>
                      <p className="ant-upload-hint">
                        Support for a single or bulk upload.
                      </p>
                    </Dragger>
                  </Col>
                </Row>

                <hr className="dropdown-divider my-4" />

                <Row>
                  <Col span={24} offset={0}>
                    <h4 className="card-title mb-3">DHL CSV</h4>
                    <Dragger {...buildUploadProps({
                      name: 'dhl_csv',
                      store: dhlInvoiceCSVMap,
                      mutex: dhlInvoiceCSVMapMutex,
                      parse: (file) => parseCSVFile({
                        file,
                        headers: DHLCSVHeaders,
                        parser: invoice.parseDHLRecordListToInvoiceMap,
                        store: dhlInvoiceCSVMap,
                      }),
                    })}>
                      <p className="ant-upload-drag-icon">
                        <InboxOutlined />
                      </p>
                      <p className="ant-upload-text">Click or drag file to this area to upload</p>
                      <p className="ant-upload-hint">
                        Support for a single or bulk upload.
                      </p>
                    </Dragger>
                  </Col>
                </Row>

                <hr className="dropdown-divider my-4" />

                <Row>
                  <Col span={24} offset={0}>
                    <h4 className="card-title mb-3">FedEx CSV</h4>
                    <Dragger {...buildUploadProps({
                      name: 'fedex_csv',
                      store: fedexInvoiceCSVMap,
                      mutex: fedexInvoiceCSVMapMutex,
                      parse: (file) => parseCSVFile({
                        file,
                        headers: FedExCSVHeaders,
                        parser: invoice.parseFedExRecordListToInvoiceMap,
                        store: fedexInvoiceCSVMap,
                      }),
                    })}>
                      <p className="ant-upload-drag-icon">
                        <InboxOutlined />
                      </p>
                      <p className="ant-upload-text">Click or drag file to this area to upload</p>
                      <p className="ant-upload-hint">
                        Support for a single or bulk upload.
                      </p>
                    </Dragger>
                  </Col>
                </Row>

                <hr className="dropdown-divider my-4" />

                <div className="row">
                  <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                    <label className="form-label">Override Shipme Account</label>
                    <Input
                      style={{ width: "100%" }}
                      value={overrideShipmeAcct}
                      onChange={(e) => setOverrideShipmeAcct(e.target.value)}
                    />
                  </div>
                </div>

                <hr className="dropdown-divider my-4" />

                <Row>
                  <Col span={24} offset={0}>
                    {
                      isLoading ? <Loader /> : <Button type="primary" block onClick={() => {
                        setIsLoading(true);

                        let merged = {}
                        const allInvoiceMaps = [
                          ...Object.values(upsInvoiceCSVMap),
                          ...Object.values(dhlInvoiceCSVMap),
                          ...Object.values(fedexInvoiceCSVMap),
                        ];
                        allInvoiceMaps.forEach((invoiceMap) => {
                          if (overrideShipmeAcct?.trim()) {
                            Object.values(invoiceMap).forEach((inv) => {
                              merged = invoice.mergeInvoiceMap(merged, { [overrideShipmeAcct]: inv })
                            })
                            return;
                          }

                          merged = invoice.mergeInvoiceMap(merged, invoiceMap)
                        });

                        invoice.generateExcelInvoice({
                          overrideShipmeAcct: overrideShipmeAcct?.trim(),
                          invoiceMap: merged,
                        }).catch((e) => {
                          message.error(`Failed to generate excel invoice: ${e}`);
                        }).finally(() => { setIsLoading(false) })
                      }}>
                        Generate
                      </Button>
                    }
                  </Col>
                </Row>
              </div>
            </div>
          </div>
        </div>
      </LayoutAdmin >
    </>
  );
}
export default Invoice;
