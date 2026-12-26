import { useEffect, useState } from 'react';
import { slots } from './dates.js';

export default function ReadingForm({
  selectedDate,
  today,
  editing,
  onSave,
  onCancel,
  busy,
  serverError,
}) {
  const [date, setDate] = useState(selectedDate);
  const [slot, setSlot] = useState('morning');
  const [value, setValue] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setDate(editing?.date || selectedDate);
    setSlot(editing?.slot || 'morning');
    setValue(editing ? String(editing.value) : '');
    setError('');
  }, [selectedDate, editing]);

  async function submit(event) {
    event.preventDefault();
    setError('');

    if (!date) {
      setError('Please select a valid date.');
      return;
    }
    if (date > today) {
      setError('Date cannot be in the future.');
      return;
    }
    if (value.trim() === '') {
      setError('Please enter a glucose value.');
      return;
    }
    if (!/^\d+$/.test(value) || Number(value) < 40 || Number(value) > 600) {
      setError('Value must be a whole number between 40 and 600 mg/dl.');
      return;
    }

    const success = await onSave({ date, slot, value: Number(value) }, editing?.id);
    if (success && !editing) setValue('');
  }

  return (
    <form className="reading-form" onSubmit={submit} noValidate>
      <div className="form-top">
        <div>
          <span className="eyebrow">JOURNAL ENTRY</span>
          <h2>{editing ? 'Edit reading' : 'Log a reading'}</h2>
        </div>
        <span className="form-badge">{editing ? 'EDIT' : 'NEW'}</span>
      </div>

      <label htmlFor="entry-date">Reading date</label>
      <input
        id="entry-date"
        type="date"
        value={date}
        max={today}
        onChange={(e) => setDate(e.target.value)}
      />

      <label htmlFor="entry-slot">Time slot</label>
      <select
        id="entry-slot"
        value={slot}
        onChange={(e) => setSlot(e.target.value)}
      >
        {slots.map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>

      <label htmlFor="entry-value">Blood glucose</label>
      <div className="value-field">
        <input
          id="entry-value"
          type="number"
          inputMode="numeric"
          min="40"
          max="600"
          step="1"
          placeholder="e.g. 112"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <span>mg/dl</span>
      </div>
      <small className="hint">Enter a whole number between 40 and 600.</small>

      {(error || serverError) && (
        <p className="error" role="alert">
          {error || serverError}
        </p>
      )}

      <button type="submit" className="primary full" disabled={busy}>
        {busy ? 'Saving…' : editing ? 'Save changes' : 'Add reading'}{' '}
        <span aria-hidden="true">→</span>
      </button>

      {editing && (
        <button type="button" className="subtle full" onClick={onCancel}>
          Cancel edit
        </button>
      )}
    </form>
  );
}
