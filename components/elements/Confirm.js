import { Modal } from 'antd';

export default function Confirm({ title, content }) {
  return new Promise((resolve, reject) => {
    Modal.confirm({
      title: title,
      content: content,
      onCancel: () => { resolve(false); },
      onOk: () => { resolve(true); },
    })
  })
}