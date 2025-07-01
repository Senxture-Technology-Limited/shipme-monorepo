import { PARTNER, PARTNER_MAP, SENDGRID_TEMPLATE } from '../../helpers/constants';
import SendGridClient, { SendgridEmailTemplateOptions } from './client';


class Sendgrid {
  private to: string;
  private from: string;
  private client: SendGridClient;

  constructor() {
    this.client = new SendGridClient(strapi.config.get('url.sendgrid.apiKey', ''));
    this.from = strapi.config.get('url.sendgrid.from', '');
    this.to = strapi.config.get('url.sendgrid.to', '');
  }

  /**
   * Send welcome email
   */
  async sendCredentialBlockedEmail(params: { credential: any }): Promise<any> {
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
        <br/>
        <p>Best regards,</p>
        <p>Shipme Dashboard</p>
        `,
      },
    };

    return this.client.sendDynamicEmailTemplate(options);
  }
}

export default new Sendgrid(); 