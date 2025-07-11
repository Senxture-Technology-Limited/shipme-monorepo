import { PARTNER, PARTNER_MAP, SENDGRID_TEMPLATE } from '../../helpers/constants';
import SendGridClient, { SendgridEmailTemplateOptions } from './client';


class Sendgrid {
  private to: string;
  private from: string;
  private client: SendGridClient;

  constructor() {
    this.client = new SendGridClient();
    this.from = strapi.config.get('url.sendgrid.from', '');
    this.to = strapi.config.get('url.sendgrid.to', '');
  }

  /**
   * Send welcome email
   */
  async sendCredentialBlockedEmail(params: { credential: any, reason: string }): Promise<any> {
    const { credential } = params;

    const options: SendgridEmailTemplateOptions = {
      to: this.to,
      from: this.from,
      templateId: SENDGRID_TEMPLATE.SHIPME_INTERNAL,
      dynamicTemplateData: {
        subject: 'Credential Blocked!',
        content: `
        <p>Dear Admin,</p>
        <br/>
        <p>Credential has been blocked.</p>
        <p>Partner: ${PARTNER_MAP[credential.partner].name}</p>
        <p>Account No: ${credential.account_no}</p>
        <p>Display Name: ${credential.display_name}</p>
        <p>Reason: ${params.reason || 'Unknown'}</p>
        <br/>
        <p>Best regards,</p>
        <p>Shipme Dashboard</p>
        `,
      },
    };

    return this.client.sendDynamicEmailTemplate(options);
  }

  async sendShipmentDeliveredEmail(params: { customer: any, order: any }): Promise<any> {
    const { customer, order } = params;
    const contactList = JSON.parse(customer.contact_json_list_str)
    const contact = contactList.length > 0 ? contactList[0] : null

    const options: SendgridEmailTemplateOptions = {
      to: contact?.email || this.to,
      from: this.from,
      templateId: SENDGRID_TEMPLATE.SHIPME_INTERNAL,
      dynamicTemplateData: {
        subject: 'Shipment Delivered' + (!contact ? ` (${customer.acct_no} missing contact email)` : ''),
        content: `
        <p>Dear ${contact?.name || customer.company},</p>
        <br/> 
        <p>Your shipment has been delivered.</p>
        <p>Order ID: ${order.order_id}</p>
        <p>Tracking Number: ${order.track_no}</p>
        <p>Tracking Status: ${order.tracking_status}</p>
        <br/>
        <p>Best regards,</p>
        <p>Shipme</p>
        `,
      },
    };

    return this.client.sendDynamicEmailTemplate(options);
  }
}

export default new Sendgrid(); 