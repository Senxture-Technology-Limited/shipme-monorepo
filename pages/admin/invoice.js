import LayoutAdmin from "../../components/layout/LayoutAdmin";
import { message, Button, Upload, Row, Col } from 'antd';
import { UploadOutlined, InboxOutlined } from '@ant-design/icons';
import { useState } from "react";
import csv from "../../utils/csv";
import invoice from "../../utils/invoice";

const { Mutex } = require('async-mutex');
const { Dragger } = Upload;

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
  let upsInvoiceCSVMap = {};
  const upsInvoiceMapMutex = new Mutex();

  const parseUPSCSV = async (file) => {
    await upsInvoiceMapMutex.acquire()
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          let recordList = csv.csvToJSON({
            csv: e.target.result,
            headers: { ...UPSCSVHeaders },
          });

          upsInvoiceCSVMap[file.uid] = invoice.parseRecordListToInvoiceMap(recordList, upsInvoiceCSVMap[file.uid] || {})

          resolve();
        } catch (e) {
          reject(`invalid CSV: ${e}`);
        } finally {
          upsInvoiceMapMutex.release()
        }
      };

      reader.readAsText(file)
    })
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

                <div className="row">
                  <div className="col-xxl-6 col-xl-6 col-lg-6">
                    <h4 className="card-title mb-3">Customer Excel</h4>
                    <Upload {...{
                      name: 'customer_csv',
                      onChange(info) { },
                    }}>
                      <Button icon={<UploadOutlined />}>Click to Upload</Button>
                    </Upload>
                  </div>
                  <div className="col-xxl-6 col-xl-6 col-lg-6">
                    <h4 className="card-title mb-3">Fuel Excel</h4>
                    <Upload {...{
                      name: 'fuel_csv',
                      onChange(info) { },
                    }}>
                      <Button icon={<UploadOutlined />}>Click to Upload</Button>
                    </Upload>
                  </div>
                </div>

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
                        await parseUPSCSV(file).then(() => {
                          message.success(`${file.name} file uploaded successfully.`);
                          isSuccess = true
                        }).catch((msg) => {
                          message.error(`${file.name} ${msg}`);
                        })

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

                <Row>
                  <Col span={24} offset={0}>
                    <Button type="primary" block onClick={() => {
                      let merged = {}
                      Object.values(upsInvoiceCSVMap).forEach((invoiceMap) => {
                        merged = invoice.mergeInvoiceMap(merged, invoiceMap)
                      })

                      invoice.generateExcelInvoice(merged)
                    }}>
                      Generate
                    </Button>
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
