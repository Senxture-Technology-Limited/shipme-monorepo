
import { Drawer } from "antd";
import CredentialUpdateForm from "../form/CredentialUpdateForm";

export default function CredentialUpdateDrawer({ credential, open, onClose, onSuccess }) {
  return (
    <>
      <Drawer
        title="Update Credential"
        placement="right"
        onClose={onClose}
        open={open}
        width="75%"
      >
        {open ? <>
          <CredentialUpdateForm
            credential={credential}
            onSubmit={() => {
              onSuccess()
              onClose()
            }}
            onDelete={() => {
              onSuccess()
              onClose()
            }}
          />
        </> : null}
      </Drawer >
    </>
  )
}
