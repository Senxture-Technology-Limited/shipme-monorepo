import LayoutAdmin from "../../components/layout/LayoutAdmin";
import { message, Button, Upload, Row, Col, Input, InputNumber } from 'antd';
import { UploadOutlined, InboxOutlined } from '@ant-design/icons';

import * as XLSX from 'xlsx';
import csv from "../../utils/csv";
import invoice from "../../utils/invoice";
import moment from "moment";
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

  const [peakSeasonDiscountPercentage, setPeakSeasonDiscountPercentage] = useState(100)
  const [overrideShipmeAcct, setOverrideShipmeAcct] = useState("")
  const [customerMap, setCustomerMap] = useState({})
  const [fuelSurchargeList, setFuelSurchargeList] = useState([]);
  const upsInvoiceCSVMap = React.useMemo(() => {return {}}, []);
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
        throw(`invalid CSV: ${e}`);
      }
    };

    reader.readAsText(file)
  }

  const parseCustomerXlsx = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const customerList = XLSX.utils.sheet_to_json(worksheet, { blankrows: false }) || [];

          setCustomerMap(
            customerList.reduce((m, customer) => {
              if (!customer["ACC NO."]) throw new Error("Missing ACC NO.");
              let serialized = {
                shipmeAcctNo: customer["ACC NO."]?.trim(),
                companyName: customer["COMPANY NAME"]?.trim(),
                manager: customer["Manager"]?.trim(),
                paymentTerm: customer["Payment term"] || 7,
                status: customer["Status"]?.trim(),
                byAcc: customer["by acc"]?.trim(),
                creditLimit: customer["Credit Limit"]?.trim(),
                specialRate: customer["Special Rate - Number form"]?.trim(),
                discount: customer["Discount"]?.trim(),
                email: customer["EMAIL"]?.trim(),
                email2: customer["EMAIL 2"]?.trim(),
                email3: customer["EMAIL 3"]?.trim(),
                contactName: customer["Contact Name"]?.trim(),
                address: customer["Address"]?.trim(),
                address1: customer["Address 1"]?.trim(),
                address2: customer["Address 2"]?.trim(),
                address3: customer["Address 3"]?.trim(),
                remark: customer["Remark"]?.trim(),
                remarkFullName: customer["Remark full name"]?.trim(),
              }

              m[serialized.shipmeAcctNo] = serialized;
              return m
            }, {})
          )

          resolve();
        } catch (e) {
          console.log(e)
          reject(`invalid XLSX: ${e}`);
        }
      };

      reader.readAsArrayBuffer(file);
    })
  }

  const parseFuelXlsx = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];

          let list = (XLSX.utils.sheet_to_json(worksheet, { blankrows: false }) || [])
            .map((fuelSurcharge) => {
              let result = {
                effectiveStartDate: moment.tz(moment(new Date((fuelSurcharge["Effective Start Date"] - 25569) * 86400 * 1000)).format("YYYY-MM-DD"), "YYYY-MM-DD", 'Asia/Hong_Kong'),
                surcharge: fuelSurcharge["Surcharge"],
              }
              result["effectiveStartDateUnixDay"] = result.effectiveStartDate.valueOf() / 1000;
              return result
            }, {})
            .sort((a, b) => a.effectiveStartDate - b.effectiveStartDate)
          setFuelSurchargeList(
            list
          )

          console.log(list)

          resolve();
        } catch (e) {
          console.log(e)
          reject(`invalid XLSX: ${e}`);
        }
      };

      reader.readAsArrayBuffer(file);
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
                      name: 'customer_xlsx',
                      accept: '.xlsx',
                      multiple: false,
                      onChange(info) {
                        const { status } = info.file;
                        if (status === 'error') {
                          message.error(`${info.file.name} file upload failed.`);
                        }
                      },
                      beforeUpload: async (file) => {
                        let isSuccess = false
                        await parseCustomerXlsx(file).then(() => {
                          message.success(`${file.name} file uploaded successfully.`);
                          isSuccess = true
                        }).catch((msg) => {
                          message.error(`${file.name} ${msg}`);
                        })

                        return isSuccess ? false : Upload.LIST_IGNORE;
                      },
                    }}>
                      <Button icon={<UploadOutlined />}>Click to Upload</Button>
                    </Upload>
                  </div>
                  <div className="col-xxl-6 col-xl-6 col-lg-6">
                    <h4 className="card-title mb-3">Fuel Excel</h4>
                    <Upload {...{
                      name: 'fuel_xlsx',
                      multiple: false,
                      onChange(info) {
                        const { status } = info.file;
                        if (status === 'error') {
                          message.error(`${info.file.name} file upload failed.`);
                        }
                      },
                      beforeUpload: async (file) => {
                        let isSuccess = false
                        await parseFuelXlsx(file).then(() => {
                          message.success(`${file.name} file uploaded successfully.`);
                          isSuccess = true
                        }).catch((msg) => {
                          message.error(`${file.name} ${msg}`);
                        })

                        return isSuccess ? false : Upload.LIST_IGNORE;
                      },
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
                  <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                    <label className="form-label">Discount (Peak Season) %</label>
                    <InputNumber
                      style={{ width: "100%" }}
                      min={1}
                      max={100}
                      value={peakSeasonDiscountPercentage}
                      onChange={setPeakSeasonDiscountPercentage}
                    />
                  </div>
                </div>

                <hr className="dropdown-divider my-4" />

                <Row>
                  <Col span={24} offset={0}>
                    {
                      isLoading ? <Loader /> : <Button type="primary" block onClick={() => {
                        setIsLoading(true);

                        if (peakSeasonDiscountPercentage <= 0 || peakSeasonDiscountPercentage > 100) {
                          message.error(`Invalid peak season discount percentage (1 - 100)`);
                          setIsLoading(false)
                          return
                        }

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
                          peakSeasonDiscountPercentage: peakSeasonDiscountPercentage,
                          invoiceMap: merged,
                          customerMap: customerMap,
                          fuelSurchargeList: fuelSurchargeList,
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
