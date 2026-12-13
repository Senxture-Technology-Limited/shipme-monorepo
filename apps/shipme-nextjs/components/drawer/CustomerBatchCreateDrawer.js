import { useState } from "react";
import CustomerTable from "../table/CustomerTable";
import { Button, Drawer, Upload, message } from "antd";
import { UploadOutlined } from "@ant-design/icons";
import * as XLSX from 'xlsx';
import moment from "moment-timezone";
import customerClient from "../../helpers/customer-client";
import { GO_RESP_CODE } from "../../services/constants";

export default function CustomerBatchCreateDrawer({ open, onClose, onSuccess }) {
  const [customerList, setCustomerList] = useState([])
  const [isButtonDisable, setIsButtonDisable] = useState(false)

  return (
    <>
      <Drawer
        title="Batch Create Customer"
        placement="right"
        onClose={() => {
          setCustomerList([]);
          onClose();
        }}
        open={open}
        width="75%"
      >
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
            try {
              setCustomerList(await parseCustomerXlsx(file))
            } catch (e) {
              console.log(e)
              message.error(`${file.name} ${e.message}`);
            }

            return Upload.LIST_IGNORE;
          },
        }}>
          <Button type="primary" icon={<UploadOutlined />}>Import .xlsx</Button>
        </Upload>

        <CustomerTable
          customerList={customerList}
          onAction={(id) => { }}
        />

        <Button
          type="primary"
          disabled={isButtonDisable}
          onClick={async () => {
            if (customerList.length <= 0) {
              message.error("Please import .xlsx");
              return
            }

            setIsButtonDisable(true)
            try {
              await customerClient.batchCreateCustomer(customerList, 'admin');
              message.success(`customers created successfully.`);
              onSuccess();
              onClose();
            } catch (resp) {
              if (!resp) {
                console.log("empty resp", resp);
                message.error("Unexpected Error");
              } else if (typeof resp != 'object') {
                message.error(resp)
              } else {
                switch (resp.code) {
                  case GO_RESP_CODE.INVALID_REQUEST:
                    message.error("Invalid .xlsx: " + resp.error_list?.join(', '));
                    break;
                  case GO_RESP_CODE.CUSTOMER_EXISTED:
                    message.error("Customer Existed: " + resp.error_list?.join(', '));
                    break;
                  default:
                    message.error(resp.message);
                }
              }
            } finally {
          setIsButtonDisable(false)
        }
          }}
        >Confirm & Create</Button>
    </Drawer >
    </>
  )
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
        let customerList = XLSX.utils.sheet_to_json(worksheet, { blankrows: false }) || [];
        customerList = customerList.map((customer) => {
          // remove space and to lower for all keys in object
          let serializedCustomer = {}
          for (let key in customer) {
            serializedCustomer[key.toLowerCase().replace(/ /g, '')] = customer[key]
          }
          customer = serializedCustomer
          console.log(customer)

          // check if customer contains account number
          console.log(customer['accno.'])
          if (!customer["accno."]) throw new Error("Missing ACC NO.");

          // handle contact
          let contactName = customer["contactname"]?.trim();
          let contactList = []
          if (customer["email"]?.trim()) contactList.push({ contact_name: contactName, email: customer["email"]?.trim() })
          if (customer["email2"]?.trim()) contactList.push({ contact_name: contactName, email: customer["email2"]?.trim() })
          if (customer["email3"]?.trim()) contactList.push({ contact_name: contactName, email: customer["email3"]?.trim() })
          if (customer["contactno."]) {
            if (contactList.length >= 1) {
              contactList[0].phone_no = `${customer["contactno."]}`
            } else {
              contactList.push({ contact_name: contactName, phone_no: customer["contactno."]?.trim() })
            }
          }

          // handle address
          let address = {}
          if (customer["address"]?.trim()) address.line_1 = customer["address"]?.trim()
          if (customer["address1"]?.trim()) address.line_2 = customer["address1"]?.trim()
          if (customer["address2"]?.trim()) address.line_3 = customer["address2"]?.trim()
          if (customer["address3"]?.trim()) address.line_4 = customer["address3"]?.trim()

          // handle remark
          let remarks = customer["remark"]?.trim() || ''
          if (customer["remarkfullname"]?.trim()) {
            remarks += (remarks ? '\n' : '') + customer["remarkfullname"]?.trim()
          }

          // TODO : handle discount

          let openaccdate = customer["openaccdate"]
          let isOpenacctdateValid = typeof openaccdate === 'number' && openaccdate > 0
          return {
            acct_no: customer["accno."]?.trim(),
            company: customer["companyname"]?.trim(),
            manager: customer["manager"]?.trim(),
            registered_at: isOpenacctdateValid ? moment('1899-12-31').add(openaccdate, 'days').utc().format() : null,
            payment_term_in_days: parseInt(customer["paymentterm"]),
            status: customer["status"]?.trim()?.toLowerCase(),
            credit_limit: customer["creditlimit"]?.trim(),
            payment_schedule: customer["paymentsechulde"]?.trim() || customer["paymentscheduled"]?.trim(),
            discount: customer["discount"]?.trim(),
            contact_list: contactList,
            address: address,
            remarks: remarks,
          }
        })

        resolve(customerList);
      } catch (e) {
        console.log(e)
        reject(`invalid XLSX: ${e}`);
      }
    };

    reader.readAsArrayBuffer(file);
  })
}
