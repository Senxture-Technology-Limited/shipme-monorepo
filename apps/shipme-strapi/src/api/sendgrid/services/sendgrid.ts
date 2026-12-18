import { PARTNER, PARTNER_MAP, SENDGRID_TEMPLATE } from '../../../helpers/constants';
import SendGridClient, { SendgridEmailTemplateOptions } from './client';
import moment from "moment";


class Sendgrid {
  private client: SendGridClient;

  constructor() {
    this.client = new SendGridClient();
  }

  private getFrom(): string {
    return strapi.config.get('url.sendgrid.from', '');
  }

  private getTo(): string {
    return strapi.config.get('url.sendgrid.to', '');
  }

  /**
   * Send welcome email
   */
  async sendCredentialBlockedEmail(params: { credential: any, reason: string, action?: string, reference?: string, status?: number, errorCode?: string, errorMessage?: string }): Promise<any> {
    const { credential } = params;
    const escape = (value: any) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const options: SendgridEmailTemplateOptions = {
      to: this.getTo(),
      from: this.getFrom(),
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
        <p>Triggered By: ${escape(params.action || 'Unknown')}</p>
        ${params.reference ? `<p>Reference: ${escape(params.reference)}</p>` : ''}
        <p>HTTP Status Code: ${escape(params.status || 'N/A')}</p>
        <p>Error Code: ${escape(params.errorCode || 'N/A')}</p>
        <p>Error Message: ${escape(params.errorMessage || 'N/A')}</p>
        <br/>
        <p>Best regards,</p>
        <p>Shipme Dashboard</p>
        `,
      },
    };

    return this.client.sendDynamicEmailTemplate(options);
  }

  async sendFollowUpProcessingOrderEmail(params: { to: string, name: string, order: any, daysAgo: number }): Promise<any> {
    return this.sendShipmentTrackingStatusEmail({ ...params, subject: `Follow Up Processing Order (${params.daysAgo} days)`, headline: `Your shipment is processing (${params.daysAgo} days)`, isBccAdmin: true });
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
      to: to || this.getTo(),
      from: this.getFrom(),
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

    if (!!params.isBccAdmin) options.bcc = this.getTo();

    return this.client.sendDynamicEmailTemplate(options);
  }
}

export default new Sendgrid(); 