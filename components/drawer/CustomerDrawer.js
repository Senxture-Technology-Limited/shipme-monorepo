import { useEffect, useState } from "react";
import { Button, Collapse, Descriptions, Drawer, Popconfirm, message } from "antd";
import RateCardCollectionTable from "../table/RateCardCollectionTable";
import CustomerRateCardAssignForm from "../form/CustomerRateCardAssignForm";
import PssDiscountAssignmentTable from "../table/PssDiscountAssignmentTable";
import discountClient from "../../helpers/discount-client";
import CustomerPssDiscountAssignForm from "../form/CustomerPssDiscountAssignForm";
import CustomerUpdateForm from "../form/CustomerUpdateForm";
import { MinusCircleOutlined } from "@ant-design/icons";
import CustomerCredentialAssignForm from "../form/CustomerCredentialAssignForm";
import CustomerCredentialAssignmentTable from "../table/CustomerCredentialAssignmentTable";
import credentialClient from "../../helpers/credential-client";
import CustomerCredentialBatchCreateAssignForm from "../form/CustomerCredentialBatchCreateAssignForm";
import CustomerQuotationPercentageForm from "../form/CustomerQuotationPercentageForm";
let rateCardClient = require('../../helpers/rate-card-client')

export default function CustomerDrawer({ customer, open, onClose, onUpdate }) {
  const [showUpdate, setShowUpdate] = useState(false);

  const [allRateCardGroupList, setAllRateCardGroupList] = useState([]);
  const [rateCardGroupList, setRateCardGroupList] = useState([]);
  const [discountAssignmentList, setDiscountAssignmentList] = useState([]);
  const [quotationPercentageAssignment, setQuotationPercentageAssignment] = useState(null);
  const [credentialAssignmentList, setCredentialAssignmentList] = useState([]);
  const [batchCreateCredentialAssignmentList, setBatchCreateCredentialAssignmentList] = useState([]);

  const [allCredentialList, setAllCredentialList] = useState([]);

  async function refresh(customer) {
    rateCardClient.listAssignableRateCardGroups('admin').then(resp => {
      setAllRateCardGroupList(resp?.data || [])
    })

    if (!customer) return

    rateCardClient.listAssignedRateCardCollectionByCustomer(customer.acct_no, 'admin').then(resp => {
      setRateCardGroupList(resp?.data || [])
    })

    discountClient.listCustomerAssignedPssDiscount(customer.acct_no, 'admin').then(resp => {
      setDiscountAssignmentList(resp?.data || [])
    })

    discountClient.listCustomerAssignedQuotationPercentage(customer.acct_no, 'admin').then(resp => {
      setQuotationPercentageAssignment(resp?.data?.[0] || null)
    })

    credentialClient.listCustomerAssignedCredential(customer.acct_no, 'admin').then(resp => {
      setCredentialAssignmentList(resp?.data || [])
    })

    credentialClient.listCustomerAssignedBatchCreateCredential(customer.acct_no, 'admin').then(resp => {
      setBatchCreateCredentialAssignmentList(resp?.data || [])
    })
  }

  useEffect(() => {
    refresh(customer)
    credentialClient.all('admin').then(resp => {
      setAllCredentialList(resp?.data || [])
    })
  }, [customer])

  return (
    <>
      <Drawer
        title={`${customer?.acct_no} (${customer?.company})`}
        placement="right"
        onClose={() => {
          setShowUpdate(false)
          onClose()
        }}
        open={open}
        width="75%"
      >
        <Collapse defaultActiveKey={['customer_details']}>
          <Collapse.Panel header="Customer Details" key="customer_details">
            {showUpdate ?
              <CustomerUpdateForm
                customer={customer}
                onSubmit={() => {
                  refresh(customer)
                  setShowUpdate(false)
                  !!onUpdate && onUpdate()
                }}
                onCancel={(() => { setShowUpdate(false) })}
              /> :
              <>
                <Descriptions bordered column={{ xxl: 1, xl: 1, lg: 1, md: 1, sm: 1, xs: 1 }}>
                  <Descriptions.Item label="Acct No.">{customer?.acct_no || 'N/A'}</Descriptions.Item>
                  <Descriptions.Item label="Company">{customer?.company || 'N/A'}</Descriptions.Item>
                  <Descriptions.Item label="Open Acc Date">{customer?.open_acct_date}</Descriptions.Item>
                  <Descriptions.Item label="Manager">{customer?.manager || 'N/A'}</Descriptions.Item>
                  <Descriptions.Item label="Payment Term (days)">{customer?.payment_term_in_days || 'N/A'}</Descriptions.Item>
                  <Descriptions.Item label="Payment Schedule">{customer?.payment_schedule || 'N/A'}</Descriptions.Item>
                  <Descriptions.Item label="Status">{customer?.status || 'N/A'}</Descriptions.Item>
                  <Descriptions.Item label="Credit Limit">{customer?.credit_limit || 'N/A'}</Descriptions.Item>
                  <Descriptions.Item label="Discount">{customer?.discount || 'N/A'}</Descriptions.Item>
                  <Descriptions.Item label="Contacts">{customer?.contacts_html || 'N/A'}</Descriptions.Item>
                  <Descriptions.Item label="Address">{customer?.address_html || 'N/A'}</Descriptions.Item>
                  <Descriptions.Item label="Remarks">{customer?.remarks || 'N/A'}</Descriptions.Item>
                </Descriptions>
                <br />
                <Button type="primary" onClick={() => { setShowUpdate(true) }}>Update</Button>
              </>
            }
          </Collapse.Panel>
          <Collapse.Panel header="Assigned Rate Cards" key="assigned_rate_cards">
            <CustomerRateCardAssignForm
              customer={customer}
              rateCardGroupList={filterAssignedRateCardGroups(allRateCardGroupList, rateCardGroupList)}
              onAssigned={() => { refresh(customer) }}
            />

            <RateCardCollectionTable
              collectionList={rateCardGroupList}
              pagination={false}
              getManageHref={(record) => {
                const groupId = record.rate_card_group_id || record.collection_id
                return `/admin/rate-card?group_id=${encodeURIComponent(groupId)}`
              }}
              actionColumnList={[
                {
                  title: '',
                  dataIndex: 'action',
                  key: 'name',
                  render: (text, record) => {
                    return <>
                      <Popconfirm
                        title="Confirm Remove"
                        description="Confirm to remove this rate card assignment?"
                        onConfirm={() => {
                          rateCardClient.unassignRateCardGroup({
                            groupId: record.rate_card_group_id,
                            customerAcctNo: customer.acct_no,
                          }, 'admin').then(resp => {
                            if (!resp?.data) {
                              console.error(resp)
                              message.error("Network Error")
                              return
                            }
                            message.success("Rate card assignment removed")
                            refresh(customer)
                          }).catch(err => {
                            console.error(err)
                            message.error(err?.code ? err.message : "Network Error")
                          })
                        }}
                      >
                        <MinusCircleOutlined onClick={() => { }} />
                      </Popconfirm>
                    </>
                  }
                }
              ]}
            />
          </Collapse.Panel>
          <Collapse.Panel header="Quotation Percentage" key="quotation_percentage">
            <CustomerQuotationPercentageForm
              customer={customer}
              assignment={quotationPercentageAssignment}
              onChanged={() => { refresh(customer) }}
            />
          </Collapse.Panel>
          <Collapse.Panel header="Assigned PSS Discount" key="assigned_pss_discount">
            <CustomerPssDiscountAssignForm
              customer={customer}
              onAssigned={() => { refresh(customer) }}
            />

            <PssDiscountAssignmentTable
              discountAssignmentList={discountAssignmentList}
              pagination={false}
              actionColumnList={[
                {
                  title: '',
                  dataIndex: 'action',
                  key: 'name',
                  render: (text, record) => {
                    return <>
                      <Popconfirm
                        title="Confirm Remove"
                        description="Confirm to remove this discount assignment?"
                        onConfirm={() => {
                          discountClient.unassignDiscount({ id: record.id }, 'admin').then(resp => {
                            if (resp?.data) {
                              message.success("Rate card assignment removed")
                              refresh(customer)
                            }
                          }).catch(err => {
                            console.error(err)
                            message.error(err?.code ? err.message : "Network Error")
                          })
                        }}
                      >
                        <MinusCircleOutlined onClick={() => { }} />
                      </Popconfirm>
                    </>
                  }
                }
              ]}
            />
          </Collapse.Panel>
          <Collapse.Panel header="Assigned Credential" key="assigned_credential">
            <CustomerCredentialAssignForm
              customer={customer}
              credentialList={allCredentialList}
              onAssigned={() => { refresh(customer) }}
            />
            <CustomerCredentialAssignmentTable
              assignmentList={credentialAssignmentList}
              credentialList={allCredentialList} // TODO: get credential and set as map
              pagination={false}
              actionColumnList={[
                {
                  title: '',
                  dataIndex: 'action',
                  key: 'name',
                  render: (text, record) => {
                    return <>
                      <Popconfirm
                        title="Confirm Remove"
                        description="Confirm to remove this credential?"
                        onConfirm={() => {
                          credentialClient.unassignCredential({ assignmentId: record.id }, 'admin').then(resp => {
                            if (resp?.data) {
                              message.success("Credential assignment removed")
                              refresh(customer)
                            }
                          }).catch(err => {
                            console.error(err)
                            message.error(err?.code ? err.message : "Network Error")
                          })
                        }}
                      >
                        <MinusCircleOutlined onClick={() => { }} />
                      </Popconfirm>
                    </>
                  }
                }
              ]}
            />
          </Collapse.Panel>
          <Collapse.Panel header="Batch Create Credential" key="batch_create_credential">
            <CustomerCredentialBatchCreateAssignForm
              customer={customer}
              credentialList={allCredentialList}
              onAssigned={() => { refresh(customer) }}
            />
            <CustomerCredentialAssignmentTable
              assignmentList={batchCreateCredentialAssignmentList}
              credentialList={allCredentialList} // TODO: get credential and set as map
              pagination={false}
              actionColumnList={[
                {
                  title: '',
                  dataIndex: 'action',
                  key: 'name',
                  render: (text, record) => {
                    return <>
                      <Popconfirm
                        title="Confirm Remove"
                        description="Confirm to remove this credential?"
                        onConfirm={() => {
                          credentialClient.unassignCredential({ assignmentId: record.id }, 'admin').then(resp => {
                            if (resp?.data) {
                              message.success("Credential assignment removed")
                              refresh(customer)
                            }
                          }).catch(err => {
                            console.error(err)
                            message.error(err?.code ? err.message : "Network Error")
                          })
                        }}
                      >
                        <MinusCircleOutlined onClick={() => { }} />
                      </Popconfirm>
                    </>
                  }
                }
              ]}
            />
          </Collapse.Panel>
        </Collapse>

        <br />
        <br />
      </Drawer >
    </>
  )
}

function filterAssignedRateCardGroups(allList, assignedList) {
  const assignedIdList = assignedList.map((assigned) => assigned.rate_card_group_id)
  return allList.filter((group) => !assignedIdList.includes(group.rate_card_group_id))
}