
import { Drawer } from "antd";
import CredentialCreateForm from "../form/CredentialCreateForm";

export default function CredentialCreateDrawer({ open, onClose, onSuccess }) {
  return (
    <>
      <Drawer
        title="Create Credential"
        placement="right"
        onClose={onClose}
        open={open}
        width="75%"
      >
        {open ? <>
          <CredentialCreateForm
            onSubmit={() => {
              onSuccess()
              onClose()
            }}
          />
        </> : null}
      </Drawer >
    </>
  )
}
