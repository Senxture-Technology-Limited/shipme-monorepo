
import CredentialForm from "./CredentialForm";
import { credentialService } from "../../services/credential.service";
import { Popconfirm, message } from "antd";
import { MinusCircleOutlined } from "@ant-design/icons";

export default function CredentialUpdateForm({ credential, onSubmit, onDelete }) {
  return (
    <>
      <CredentialForm
        credential={credential}
        buttonList={[
          {
            type: 'primary',
            txt: "UPDATE",
            onClick: (values) => {
              credentialService.update(credential.id, { data: values }).then(() => { !!onSubmit && onSubmit(); })
            }
          },
          {
            type: 'primary',
            txt: "DELETE",
            skipValidate: true,
            isDanger: true,
            popConfirm: {
              title: 'Confirm Remove Credential',
              description: 'Confirm to remove this credential?',
            },
            onClick: () => {
              credentialService.remove(credential.id).then(resp => {
                if (!resp) {
                  console.error(resp)
                  message.error("Network Error")
                  return
                }
                message.success("Credential removed")
                !!onDelete && onDelete()
              }).catch(err => {
                console.error(err)
                message.error(err?.code ? err.message : "Network Error")
              })
            },
          },
        ]}
      />

    </>
  );
}

