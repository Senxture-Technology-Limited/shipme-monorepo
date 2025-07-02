
export interface SendgridEmailTemplateOptions {
  to: string | string[];
  from: string;
  templateId?: string;
  dynamicTemplateData?: Record<string, any>;
}

export class SendGridClient {
  private apiKey: string;
  private sgMail: any;

  constructor() {
    this.apiKey = strapi.config.get('url.sendgrid.apiKey', '');
    if (!this.apiKey) {
      throw new Error('SendGrid API key is required. Set SENDGRID_API_KEY environment variable or pass it to the constructor.');
    }
    this.sgMail = require('@sendgrid/mail');
    this.sgMail.setApiKey(this.apiKey);
  }

  /**
   * Send a simple email
   */
  async sendDynamicEmailTemplate(options: SendgridEmailTemplateOptions): Promise<any> {
    try {
      console.log('SendGrid email options:', options.from);
      console.log('SendGrid email options:', options.to);
      console.log('SendGrid email options:', options.templateId);
      console.log('SendGrid email options:', options.dynamicTemplateData);
      console.log('SendGrid email options:', this.apiKey);

      const msg = {
        to: options.to,
        from: options.from,
        templateId: options.templateId,
        dynamicTemplateData: options.dynamicTemplateData,
      };

      const response = await this.sgMail.send(msg);
      return response;
    } catch (error) {
      console.error('SendGrid email error:', error?.response?.body);
      console.error('SendGrid email error:', options.from);
      throw error;
    }
  }


}

export default SendGridClient; 