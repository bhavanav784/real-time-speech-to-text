import Modal from '../common/Modal.jsx';
import Button from '../common/Button.jsx';

export default function ConfirmDeleteModal({ item, onConfirm, onClose }) {
  return (
    <Modal
      title="Delete transcription"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="danger-solid" onClick={() => onConfirm(item.id)}>Delete transcription</Button>
        </>
      }
    >
      <p className="modal__msg">This permanently removes the transcription below.</p>
      <blockquote className="quote" lang={item.language.split('-')[0]}>{item.text}</blockquote>
    </Modal>
  );
}
