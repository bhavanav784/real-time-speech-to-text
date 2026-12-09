import { useState } from 'react';
import Modal from '../common/Modal.jsx';
import Button from '../common/Button.jsx';

export default function EditModal({ item, onSave, onClose }) {
  const [text, setText] = useState(item.text);
  const canSave = text.trim() && text !== item.text;

  return (
    <Modal
      title="Edit transcription"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!canSave} onClick={() => onSave(item.id, text.trim())}>
            Save changes
          </Button>
        </>
      }
    >
      <label className="sr-only" htmlFor="edit-text">Transcription text</label>
      <textarea
        id="edit-text"
        className="transcript transcript--modal"
        value={text}
        onChange={(e) => setText(e.target.value)}
        autoFocus
        spellCheck={false}
      />
    </Modal>
  );
}
