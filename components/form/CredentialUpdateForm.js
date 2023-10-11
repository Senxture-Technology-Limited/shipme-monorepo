
import CredentialForm from "./CredentialForm";
import { credentialService } from "../../services/credential.service";

export default function CredentialUpdateForm({ credential, onSubmit }) {
  return (
    <>
      <CredentialForm
        credential={credential}
        onSubmit={(values) => {
          credentialService.update(credential.id, { data: values }).then(() => { onSubmit(); })
        }}
        submitBtnTxt="UPDATE"
      />
    </>
  );
}

