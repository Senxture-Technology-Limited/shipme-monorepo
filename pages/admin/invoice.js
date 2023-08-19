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

function Invoice() {
  const [isLoading, setIsLoading] = useState(false)

  const [overrideShipmeAcct, setOverrideShipmeAcct] = useState("")
  const upsInvoiceCSVMap = React.useMemo(() => { return {} }, []);
  const upsInvoiceCSVMapMutex = React.useMemo(() => new Mutex(), []);

  const parseUPSCSV = async (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        let recordList = csv.csvToJSON({
          csv: e.target.result,
          headers: { ...UPSCSVHeaders },
        });

        upsInvoiceCSVMap[file.uid] = invoice.parseRecordListToInvoiceMap(recordList, upsInvoiceCSVMap[file.uid] || {})
      } catch (e) {
        throw (`invalid CSV: ${e}`);
      }
    };

    reader.readAsText(file)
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
                    <Dragger {...{
                      name: 'ups_csv',
                      multiple: true,
                      accept: '.csv',
                      onChange(info) {
                        const { status } = info.file;
                        if (status === 'error') {
                          message.error(`${info.file.name} file upload failed.`);
                        }
                      },
                      onDrop(e) {
                        // Tirger when files drop instead of clicking upload
                      },
                      beforeUpload: async (file) => {
                        // only allow csv file
                        if (file.type !== 'text/csv') {
                          message.error(`${file.name} is not a CSV file`);
                          return Upload.LIST_IGNORE;
                        }

                        let isSuccess = false
                        let release = await upsInvoiceCSVMapMutex.acquire();
                        try {
                          await parseUPSCSV(file).then(() => {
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
                        delete upsInvoiceCSVMap[file.uid]
                      }
                    }}>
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
                        Object.values(upsInvoiceCSVMap).forEach((invoiceMap) => {
                          if (overrideShipmeAcct?.trim()) {
                            Object.values(invoiceMap).forEach((inv) => {
                              merged = invoice.mergeInvoiceMap(merged, { [overrideShipmeAcct]: inv })
                            })
                          } else {
                            merged = invoice.mergeInvoiceMap(merged, invoiceMap)
                          }
                        })

                        console.log(upsInvoiceCSVMap)
                        console.log(merged)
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
