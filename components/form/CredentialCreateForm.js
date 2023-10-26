
import CredentialForm from "./CredentialForm";
import { credentialService } from "../../services/credential.service";

export default function CredentialCreateForm({ onSubmit }) {
  return (
    <>
      <CredentialForm
        credential={{
          vendor: "ups",
          vendor_version: 'v2_oauth',
          account_no: "",
          display_name: "",
          blocked: false,
          remarks: "",
          details: {},
          
          username: "",
          password: "",
          access_key: "",
        }}
        buttonList={[
          {
            type: 'primary',
            txt: "CREATE",
            onClick: (values) => {
              credentialService.create({ data: values }).then(() => { onSubmit() })
            }
          }
        ]}
      />
    </>
  );
}

