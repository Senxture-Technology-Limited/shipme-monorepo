
import CredentialForm from "./CredentialForm";
import { credentialService } from "../../services/credential.service";

export default function CredentialCreateForm({ onSubmit }) {
  return (
    <>
      <CredentialForm
        credential={{
          vendor: "ups",
          account_no: "",
          username: "",
          password: "",
          access_key: "",
          display_name: "",
          blocked: false,
          remarks: "",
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

