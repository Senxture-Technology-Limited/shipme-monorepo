import { PARTNER, PARTNER_MAP, SENDGRID_TEMPLATE } from '../../helpers/constants';
import SendGridClient, { SendgridEmailTemplateOptions } from './client';
import moment from "moment";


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

  async sendShipmentDeliveredEmail(params: { to: string, name: string, order: any }): Promise<any> {
    return this.sendShipmentTrackingStatusEmail({ ...params, subject: "Shipment Delivered", headline: "Your shipment has been delivered." });
  }

  async sendShipmentImportPickupEmail(params: { to: string, name: string, order: any }): Promise<any> {
    return this.sendShipmentTrackingStatusEmail({ ...params, subject: "Shipment Picked up", headline: "Your shipment has been picked up.", isBccAdmin: true });
  }

  async sendShipmentTrackingStatusEmail(params: { to: string, name: string, order: any, subject: string, headline: string, isBccAdmin?: boolean }): Promise<any> {
    const { to, name, order, subject, headline } = params;

    let timeline = ""
    for (const activity of (order.tracking?.activityList || [])) {
      const dateTime = moment.tz(activity?.unixMillis, "Asia/Hong_Kong");
      const address = activity.address || {}
      let display = address.countryA2 || address.countryA3
      timeline += `<p>${dateTime.format('YYYY-MM-DD')} ${dateTime.format('hh:mm A')} : <strong>${activity.description}</strong> (${display})</p><br/>`;
    }

    const partner = PARTNER_MAP[order.vendor]
    const service = partner.service_map[order.service]

    const options: SendgridEmailTemplateOptions = {
      to: to || this.to,
      from: this.from,
      templateId: SENDGRID_TEMPLATE.SHIPME_INTERNAL,
      dynamicTemplateData: {
        subject: subject + (!to ? ` (${order.shipme_acct_no} missing contact email)` : ''),
        content: `
        <p>Dear ${name},</p>
        <br/> 
        <p>${headline}</p>
        <br/>
        <p><strong>Service:</strong> ${partner.name} ${service.name}</p>
        <p><strong>Tracking Number:</strong> ${order.track_no}</p>
        <p><strong>Tracking Status:</strong> ${order.tracking_status}</p>
        <br/>
        ${timeline}
        <br/>
        <p>If you have any enquiries about this shipment, please contact your sales manager.</p>
        <br/>
        <p>Best regards,</p>
        <p>Shipme</p>
        `,
      },
    };

    if (!!params.isBccAdmin) options.bcc = this.to;

    return this.client.sendDynamicEmailTemplate(options);
  }
}

export default new Sendgrid(); 