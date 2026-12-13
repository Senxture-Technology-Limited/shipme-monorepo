import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { Button, Col, Divider, Form, Input, message, Row, Space, Table, Upload } from "antd";
import { InboxOutlined } from "@ant-design/icons";
import papa from 'papaparse';
import { v4 as uuid } from 'uuid';

import LayoutDashboard from "../../../components/layout/LayoutDashboard";
import BaseTable from "../../../components/table/BaseTable";
import { _VENDOR_SERVICE_KEY, _VENDOR_SERVICE_MAP } from "../../../services/vendor.service";
import { countries } from "countries-list";
import { shipmentOrderService } from "../../../services/shipment.order.service";
import { RULES } from "../../../services/constants";
import { userClient } from "../../../helpers/user-client";
import orderUtils from "../../../utils/orderUtils";
import getConfig from "next/config";
import { isTestnetEnv } from "../../../utils/runtime";

function BatchCreate() {
  const router = useRouter();

  const [me, setMe] = useState(null);

  useEffect(async () => { if (!router.isReady) return; }, [])

  return (
    <>
      <LayoutDashboard
        pageTitle="Shipment Order"
        pageTitleSub={"Shipme HK | Shipment Batch Order Page"}
        pageClass={"front"}
        pageSegments={[
          { name: "Dashboard", link: "/dashboard" },
          { name: "Order", link: "/dashboard/batch-order" },
          { name: "Batch Create", link: "/dashboard/batch-order/create" },
        ]}
        setUser={setMe}
      >
        <div className="row">
          <div className="col-12">
            {
              !!me ? <>
                <ShipmentOrderBatchCreateForm
                  user={me}
                />
              </> : null
            }
          </div>
        </div>
      </LayoutDashboard>
    </>
  );
}
export default BatchCreate;


const CSV_HEADERS = {
  external_id: 'serial no.',
  shipper_company: 'shipper company',
  shipper_contact_name: 'shipper contact name',
  shipper_phone_country: 'shipper phone country',
  shipper_phone: 'shipper phone',
  shipper_email: 'shipper email',
  shipper_country_a2: 'shipper country',
  shipper_postal_code: 'shipper postal code',
  shipper_state_province_code: 'shipper state / province code',
  shipper_city: 'shipper city',
  shipper_address_line_1: 'shipper address line 1',
  shipper_address_line_2: 'shipper address line 2',
  shipper_address_line_3: 'shipper address line 3',
  shipper_address_is_residential: 'shipper address is residential',
  shipper_reference: 'shipper reference',
  receiver_company: 'receiver company',
  receiver_contact_name: 'receiver contact name',
  receiver_phone_country: 'receiver phone country',
  receiver_phone: 'receiver phone',
  receiver_email: 'receiver email',
  receiver_country_a2: 'receiver country',
  receiver_postal_code: 'receiver postal code',
  receiver_state_province_code: 'receiver state / province code',
  receiver_city: 'receiver city',
  receiver_address_line_1: 'receiver address line 1',
  receiver_address_line_2: 'receiver address line 2',
  receiver_address_line_3: 'receiver address line 3',
  receiver_address_is_residential: 'receiver address is residential',
  shipment: 'shipment',
  good_description: 'good description',
  signature: 'signature',
  is_direct_delivery_only: 'is direct delivery only',
  ioss_no: 'ioss no',
  tax_paid_by: 'tax paid by',
  tax_account: 'tax account',
  package_weight: 'package weight',
  package_length: 'package length',
  package_width: 'package width',
  package_height: 'package height',
  package_quantity: 'package quantity',
  invoice_no: 'invoice no',
  invoice_export_reason: 'invoice export reason',
  invoice_currency: 'invoice currency',
  invoice_vat_no: 'invoice vat no',
  invoice_vat_country: 'invoice vat country',
  invoice_eori: 'invoice eori',
  invoice_eori_country: 'invoice eori country',
  invoice_product_unit: 'invoice product unit',
  invoice_product_um: 'invoice product u/m',
  invoice_product_total_weight: 'invoice product total weight',
  invoice_product_description: 'invoice product description',
  invoice_product_hs_code: 'invoice product hs code',
  invoice_product_cto: 'invoice product c/t/o',
  invoice_product_unit_value: 'invoice product unit value',
}

function ShipmentOrderBatchCreateForm({ user }) {
  const router = useRouter();
  const { publicRuntimeConfig } = getConfig();
  const { env } = publicRuntimeConfig;
  const accountNoLabel = isTestnetEnv(env) ? "Account No." : "Shipme Account No.";

  const [form] = Form.useForm();

  const [batch, setBatch] = useState(null);

  const [recordList, setRecordList] = useState([]);
  const [recordMap, setRecordMap] = useState({});
  const [isRecordListContainError, setIsRecordListContainError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  function handleBatchCreateRecordList(raw) {
    setRecordList([]);
    setIsRecordListContainError(false);

    let parsed = parseRawCsvRecordList(raw);
    setRecordList(parsed);
    setRecordMap(parsed.reduce((map, record) => { map[record.row] = record; return map; }, {}));
    setIsRecordListContainError(parsed.length > 0 && parsed.reduce((is, record) => is || record.errorList.length > 0, false));
  }

  async function handleBatchCreateRecordResp(resp) {
    if (!resp) throw new Error('Please find administrator: missing response');
    const { id, list } = resp;
    if (!Array.isArray(list) || list.length <= 0) throw new Error('Please find administrator: invalid response');

    let m = recordMap
    list.forEach((r) => {
      let record = m[r.external_id]
      if (!record) throw new Error('Please find administrator: unexpected response');
      if (!!r.error && Object.keys(r.error).length > 0) {
        record.errorList.push(r.error.message || r.error);
      } else if (!!r.order_id) {
        record.orderId = r.order_id;
        record.errorList = [];
      } else {
        record.errorList.push('Please find administrator: unexpected response')
      }
      m[r.external_id] = record;
    })

    await refreshBatch(id);
    setRecordMap(m);
    setRecordList(Object.values(m));
  }

  async function refreshBatch(batchId) {
    setBatch(null);
    const resp = await userClient.shipmentBatchGet({ filter: { id: batchId }, additional: { isShipmentRequired: true } });
    setBatch(resp);
    form.setFieldsValue({ customer_no: resp.customer_no, remarks: resp.remarks });
  }

  /* Initialize */

  const initialValues = {
    customer_no: user.acct_no,
  }

  useEffect(() => {
    if (!router.isReady) return;
    const id = router.query.id;
    if (!!id) refreshBatch(id);
  }, [])

  return <>
    <Form
      form={form}
      initialValues={initialValues}
      onValuesChange={() => { }}
      rules={[]}
    >
      {
        !!batch ? <>
          <div className="card-header px-0">
            <h4 className=" mb-0">Batch Shipment Order</h4>
          </div>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item label={accountNoLabel} name="customer_no"><Input disabled={true} /></Form.Item>
            </Col>
            <Col span={16}>
              <Form.Item label="Remarks" name="remarks"><Input disabled={true} /></Form.Item>
            </Col>
          </Row>
          <BaseTable
            columns={[
              {
                title: 'No.', key: 'external_id', dataIndex: 'external_id',
              },
              {
                title: 'Track No.', key: 'track_no', render: (text, record) => {
                  return record.status == "reviewed" ? record.track_no : <strong style={{ color: 'red' }}>{record.display_err?.order}</strong>
                }
              },
              { title: 'Details', key: 'details', render: (text, record) => <a className="btn btn-primary" target="_blank" href={`/dashboard/order/details?id=${record.id}`}>DETAILS</a> },
              {
                title: 'Shiper Reference', key: 'shipper_ref_no', dataIndex: 'shipper_ref_no',
              },
            ]}
            data={batch.shipment_order_list || []}
          />
          <Button
            type="primary"
            htmlType="submit"
            disabled={isDownloading}
            onClick={async () => {
              try {
                setIsDownloading(true);
                await orderUtils.downloadBatchZip(batch, 'user');
              } catch (e) {
                message.error(e.message);
              } finally {
                setIsDownloading(false);
              }
            }}
          >Download Zip</Button>
          <Divider />
        </> : null
      }

      <div className="card-header px-0">
        <h4 className=" mb-0">{!batch ? "Create" : "Add"}</h4>
      </div>
      <Row gutter={16}>
        {
          !batch && <>
            <Col span={8}>
              <Form.Item
                label={accountNoLabel}
                name="customer_no"
                rules={[RULES.required, RULES.customerNo]}
                className='mb-3'
              >
                <Input disabled={user.config?.allow_other_shipme_acct != true} />
              </Form.Item>
            </Col>
            <Col span={16}>
              <Form.Item
                label="Remarks"
                name="remarks"
                rules={[]}
                className='mb-3'
              >
                <Input />
              </Form.Item>
            </Col>
          </>
        }
        <Col span={24}>
          <Form.Item rules={[]}>
            <Upload.Dragger
              accept='.csv'
              maxCount={1}
              className='mb-3'
              beforeUpload={(file) => {
                // only allow max 10mb file
                const isFileSizeAllowed = file.size / 1024 / 1024 < 10;
                if (!isFileSizeAllowed) {
                  message.error('File must smaller than 10MB');
                  return Upload.LIST_IGNORE;
                }

                const reader = new FileReader();
                reader.onload = (e) => {
                  papa.parse(e.target.result, {
                    header: true,
                    skipEmptyLines: "greedy", // 跳过空行
                    complete: (results) => { handleBatchCreateRecordList(results.data); },
                    error: (error) => { message.error(`Invalid CSV: ${error.message}`); },
                  });
                };
                reader.readAsText(file);
              }}
              onRemove={() => { setRecordList([]) }}
            >
              <p className="ant-upload-drag-icon"><InboxOutlined /></p>
              <p className="ant-upload-text">Upload your batch create csv here</p>
              <p className="ant-upload-hint">Click or drag file to this area to upload</p>
            </Upload.Dragger>
          </Form.Item>
        </Col>
        <Col span={24}>
          <BaseTable
            columns={[
              { title: 'No.', key: 'row', dataIndex: 'row' },
              { title: 'Shipper', key: 'shipper', dataIndex: 'shipper' },
              { title: 'Receiver', key: 'receiver', dataIndex: 'receiver' },
              { title: 'From -> To', key: 'country', dataIndex: 'country' },
              { title: 'Service', key: 'service', dataIndex: 'service' },
              { title: 'Package', key: 'package', dataIndex: 'package' },
              { title: 'Status', key: 'status', dataIndex: 'status' },
            ]}
            data={recordList.map((record) => {
              const { row, data, errorList, orderId } = record;
              const dutyAndTax = !!data.tax_and_duty?.pay_by_acct ? `${data.tax_and_duty?.pay_by} (${data.tax_and_duty?.pay_by_acct})` : data.tax_and_duty?.pay_by;
              const pkg = data.packages[0];

              let status = "Pending Submit";
              if (!!errorList && errorList.length > 0) status = <span style={{ color: 'red' }}>{errorList.join("\n")}</span>
              if (!!orderId) status = <span style={{ color: 'green' }}>Success ({orderId})</span>

              return {
                row: row,
                shipper: `Company: ${data.shipper_company_name}\nContact: ${data.shipper_name}\nPhone: +${data.shipper_phone_country_code} ${data.shipper_phone_no}\nEmail: ${data.shipper_email}`,
                receiver: `Company: ${data.receiver_company_name}\nContact: ${data.receiver_name}\nPhone: +${data.receiver_phone_country_code} ${data.shipper_phone_no}\nEmail: ${data.receiver_email}`,
                country: `${data.shipper_country_a2} (${data.shipper_postcode}) -> ${data.receiver_country_a2} (${data.receiver_postcode})`,
                service: `Shipment: ${_VENDOR_SERVICE_MAP[`${data.vendor};${data.service}`]}\nTax Pay By: ${dutyAndTax}${!!data.signature ? '\nSignature: ' + data.signature : ''}${!!data.is_direct_delivery_only ? '\nDirect Delivery Only' : ''}`,
                package: `Dimension: ${pkg.length} x ${pkg.width} x ${pkg.height} CM \nWeight: ${pkg.weight} KG\nQuantity: ${pkg.quantity}`,
                status: status,
              }
            })}
          />
          {
            isRecordListContainError ? <div style={{ color: 'red' }}>
              Please check no.: {recordList.reduce((arr, record) => record.errorList.length > 0 ? [...arr, record.row] : arr, [])}
            </div> : false
          }
          <div className='mb-3' />
        </Col>
        <Col span={24}>
          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              disabled={isSubmitting || isRecordListContainError || recordList.length <= 0}
              onClick={async () => {
                try {
                  setIsSubmitting(true);
                  const customerNo = form.getFieldValue('customer_no');
                  const remarks = form.getFieldValue('remarks');

                  let batchId = batch?.id;
                  let batchCreateList = [];
                  let i = 0;
                  const filteredRecordList = recordList.filter(record => !record.orderId);
                  for (const record of filteredRecordList) {
                    i++;
                    batchCreateList.push({ ...record.data, shipme_acct_no: customerNo });
                    if (batchCreateList.length < 3 && i < filteredRecordList.length) continue;

                    const resp = await shipmentOrderService.createInBatch({
                      req: { batch_id: batchId, customer_no: customerNo, remarks: remarks, list: batchCreateList },
                    })
                    await handleBatchCreateRecordResp(resp);
                    batchId = batchId || resp.id;
                    batchCreateList = [];
                  }
                } catch (e) {
                  message.error(e.message);
                } finally {
                  setIsSubmitting(false);
                }
              }}
            >Submit</Button>
          </Form.Item>
        </Col>
      </Row>
    </Form >
  </>
}

function parseRawCsvRecordList(recordList) {
  let parsedRecordList = []
  let externalIdSet = new Set();
  recordList.forEach((record, i) => {
    const row = i + 1
    const vendorService = (_VENDOR_SERVICE_KEY[record[CSV_HEADERS.shipment]])?.split(";")
    const vendor = vendorService.length > 0 ? vendorService[0] : null
    const service = vendorService.length > 1 ? vendorService[1] : null

    let signatureType = ""
    switch (record[CSV_HEADERS.signature]) {
      case "":
        signatureType = ""
        break;
      case "required":
        signatureType = "1"
        break;
      case "adult required":
        signatureType = "2"
        break;
      default:
        signatureType = null;
        break;
    }

    const externalId = record[CSV_HEADERS.external_id]
    let parsed = {
      row: externalId,
      errorList: [],
      data: {
        external_id: externalId,

        shipper_country_a2: record[CSV_HEADERS.shipper_country_a2],
        shipper_postcode: record[CSV_HEADERS.shipper_postal_code],
        shipper_spcode: record[CSV_HEADERS.shipper_state_province_code],
        shipper_city: record[CSV_HEADERS.shipper_city],
        shipper_addr: record[CSV_HEADERS.shipper_address_line_1],
        shipper_addr_2: record[CSV_HEADERS.shipper_address_line_2],
        shipper_street: record[CSV_HEADERS.shipper_address_line_3],
        shipper_is_residential: !!record[CSV_HEADERS.shipper_address_is_residential],
        shipper_name: record[CSV_HEADERS.shipper_contact_name],
        shipper_company_name: record[CSV_HEADERS.shipper_company],
        shipper_phone_country_code: record[CSV_HEADERS.shipper_phone_country],
        shipper_phone_no: record[CSV_HEADERS.shipper_phone],
        shipper_email: record[CSV_HEADERS.shipper_email],
        shipper_ref_no: record[CSV_HEADERS.shipper_reference],

        receiver_country_a2: record[CSV_HEADERS.receiver_country_a2],
        receiver_postcode: record[CSV_HEADERS.receiver_postal_code],
        receiver_spcode: record[CSV_HEADERS.receiver_state_province_code],
        receiver_city: record[CSV_HEADERS.receiver_city],
        receiver_addr: record[CSV_HEADERS.receiver_address_line_1],
        receiver_addr_2: record[CSV_HEADERS.receiver_address_line_2],
        receiver_street: record[CSV_HEADERS.receiver_address_line_3],
        receiver_is_residential: !!record[CSV_HEADERS.receiver_address_is_residential],
        receiver_name: record[CSV_HEADERS.receiver_contact_name],
        receiver_company_name: record[CSV_HEADERS.receiver_company],
        receiver_phone_country_code: record[CSV_HEADERS.receiver_phone_country],
        receiver_phone_no: record[CSV_HEADERS.receiver_phone],
        receiver_email: record[CSV_HEADERS.receiver_email],

        packages: [{
          weight: parseFloat(record[CSV_HEADERS.package_weight]),
          length: parseFloat(record[CSV_HEADERS.package_length]),
          width: parseFloat(record[CSV_HEADERS.package_width]),
          height: parseFloat(record[CSV_HEADERS.package_height]),
          quantity: parseInt(record[CSV_HEADERS.package_quantity]),
        }],

        pickup: { is_needed: false },

        invoice: {
          type: "required",
          export_reason: record[CSV_HEADERS.invoice_export_reason],
          ccy: record[CSV_HEADERS.invoice_currency],
          vat: record[CSV_HEADERS.invoice_vat_no],
          vat_country: record[CSV_HEADERS.invoice_vat_country],
          eori: record[CSV_HEADERS.invoice_eori],
          eori_country: record[CSV_HEADERS.invoice_eori_country],
          products: [
            {
              no_of_unit: parseFloat(record[CSV_HEADERS.invoice_product_unit]),
              unit_measurement: record[CSV_HEADERS.invoice_product_um],
              weight: parseFloat(record[CSV_HEADERS.invoice_product_total_weight]),
              desc: record[CSV_HEADERS.invoice_product_description],
              hs_code: record[CSV_HEADERS.invoice_product_hs_code],
              origin_country_a2: record[CSV_HEADERS.invoice_product_cto],
              unit_value: parseFloat(record[CSV_HEADERS.invoice_product_unit_value]),
            }
          ],
        },

        vendor: vendor,
        service: service,
        spec_good_desc: record[CSV_HEADERS.good_description],
        ioss_no: record[CSV_HEADERS.ioss_no],
        tax_and_duty: {
          pay_by: record[CSV_HEADERS.tax_paid_by],
          pay_by_acct: record[CSV_HEADERS.tax_account],
        },
        signature_type: signatureType,
        additional: { lithium_cells: "" },
        is_direct_delivery_only: !!record[CSV_HEADERS.is_direct_delivery_only],
      },
    }

    /* validate record */

    let { data, errorList } = parsed;

    if (!data.external_id) errorList.push(`missing '${CSV_HEADERS.external_id}'`);
    if (externalIdSet.has(data.external_id)) {
      errorList.push(`duplicate '${CSV_HEADERS.external_id}': ${data.external_id}`);
    } else {
      externalIdSet.add(data.external_id);
    }

    if (!countries[data.shipper_country_a2]) errorList.push(`invalid '${CSV_HEADERS.shipper_country_a2}': '${data.shipper_country_a2}'`);
    if (!data.shipper_postcode) errorList.push(`missing '${CSV_HEADERS.shipper_postal_code}'`);
    if (!data.shipper_addr) errorList.push(`missing '${CSV_HEADERS.shipper_address_line_1}'`);
    if (!data.shipper_name) errorList.push(`missing '${CSV_HEADERS.shipper_contact_name}'`);
    if (!data.shipper_phone_country_code) errorList.push(`missing '${CSV_HEADERS.shipper_phone_country}'`);
    if (!data.shipper_phone_no) errorList.push(`missing '${CSV_HEADERS.shipper_phone}'`);

    if (!countries[data.receiver_country_a2]) errorList.push(`invalid '${CSV_HEADERS.receiver_country_a2}': '${data.receiver_country_a2}'`);
    if (!data.receiver_postcode) errorList.push(`missing '${CSV_HEADERS.receiver_postal_code}'`);
    if (!data.receiver_addr) errorList.push(`missing '${CSV_HEADERS.receiver_address_line_1}'`);
    if (!data.receiver_name) errorList.push(`missing '${CSV_HEADERS.receiver_contact_name}'`);
    if (!data.receiver_phone_country_code) errorList.push(`missing '${CSV_HEADERS.receiver_phone_country}'`);
    if (!data.receiver_phone_no) errorList.push(`missing '${CSV_HEADERS.receiver_phone}'`);

    let pkg = data.packages[0]
    if (!pkg.weight || isNaN(pkg.weight) || pkg.weight <= 0) errorList.push(`invalid '${CSV_HEADERS.package_weight}'`);
    if (!pkg.length || isNaN(pkg.weight) || pkg.length <= 0) errorList.push(`invalid '${CSV_HEADERS.package_length}'`);
    if (!pkg.width || isNaN(pkg.weight) || pkg.width <= 0) errorList.push(`invalid '${CSV_HEADERS.package_width}'`);
    if (!pkg.height || isNaN(pkg.weight) || pkg.height <= 0) errorList.push(`invalid '${CSV_HEADERS.package_height}'`);
    if (!pkg.quantity || isNaN(pkg.weight) || pkg.quantity <= 0 || !Number.isInteger(pkg.quantity)) errorList.push(`invalid '${CSV_HEADERS.package_quantity}'`);
    data.packages[0] = pkg

    let invoice = data.invoice;
    if (!invoice.export_reason) errorList.push(`missing '${CSV_HEADERS.invoice_export_reason}'`);
    if (!invoice.ccy) errorList.push(`missing '${CSV_HEADERS.invoice_currency}'`);
    if (!invoice.vat) delete invoice.vat;
    if (!invoice.vat_country) {
      delete invoice.vat_country;
    } else if (!countries[invoice.vat_country]) {
      errorList.push(`invalid '${CSV_HEADERS.invoice_vat_country}': '${invoice.vat_country}'`);
    }
    if (!invoice.eori) delete invoice.eori;
    if (!invoice.eori_country) {
      delete invoice.eori_country;
    } else if (!countries[invoice.eori_country]) {
      errorList.push(`invalid '${CSV_HEADERS.invoice_eori_country}': '${invoice.eori_country}'`);
    }
    let invoiceProduct = invoice.products[0];
    if (!invoiceProduct.no_of_unit || isNaN(invoiceProduct.no_of_unit) || invoiceProduct.no_of_unit <= 0) errorList.push(`invalid '${CSV_HEADERS.invoice_product_unit}'`);
    if (!invoiceProduct.unit_measurement) errorList.push(`missing '${CSV_HEADERS.invoice_product_um}'`);
    if (!invoiceProduct.weight || isNaN(invoiceProduct.weight) || invoiceProduct.weight <= 0) errorList.push(`invalid '${CSV_HEADERS.invoice_product_total_weight}'`);
    if (!invoiceProduct.desc) errorList.push(`missing '${CSV_HEADERS.invoice_product_description}'`);
    if (!invoiceProduct.hs_code) delete invoiceProduct.hs_code;
    if (!invoiceProduct.origin_country_a2) errorList.push(`missing '${CSV_HEADERS.invoice_product_cto}'`);
    if (!countries[invoiceProduct.origin_country_a2]) errorList.push(`invalid '${CSV_HEADERS.invoice_product_cto}': '${invoiceProduct.origin_country_a2}'`);
    invoice.products[0] = invoiceProduct
    data.invoice = invoice;

    if (!data.vendor || !data.service) errorList.push(`invalid '${CSV_HEADERS.shipment}'`);
    if (!data.spec_good_desc) errorList.push(`missing '${CSV_HEADERS.good_description}'`);
    if (!data.ioss_no) delete data.ioss_no;
    if (!data.signature_type) errorList.push(`invalid '${CSV_HEADERS.signature}'`);

    if (!data.tax_and_duty.pay_by) errorList.push(`missing '${CSV_HEADERS.tax_paid_by}'`);
    if (!data.tax_and_duty.pay_by_acct) delete data.tax_and_duty.pay_by_acct;

    parsed.data = data;
    parsed.errorList = errorList;
    parsedRecordList.push(parsed);
  });

  return parsedRecordList;
}