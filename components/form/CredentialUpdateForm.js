
import CredentialForm from "./CredentialForm";
import { credentialService } from "../../services/credential.service";

export default function CredentialUpdateForm({ credential, onSubmit }) {
  return (
    <>
      <CredentialForm
        credential={credential}
        buttonList={[
          {
            type: 'primary',
            txt: "UPDATE",
            onClick: (values) => {
              credentialService.update(credential.id, { data: values }).then(() => { onSubmit(); })
            }
          },
          {
            type: 'primary',
            txt: "DELETE",
            onClick: (values) => {
              // TODO
            },
            skipValidate: true,
            isDanger: true,
          },
        ]}
      />
    </>
  );
}

