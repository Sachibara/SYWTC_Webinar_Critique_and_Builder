import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';

export default function VoicePicker({ user, value, onChange }) {
  const [profiles, setProfiles] = useState([]);
  useEffect(() => { base44.entities.ClientVoiceProfile.filter({ created_by_id: user.id }, '-updated_date', 20).then(setProfiles).catch(() => {}); }, [user.id]);
  const current = profiles.find((p) => p.id === value);
  return (
    <div className="rounded-brand border border-ink-100 p-3 text-sm">
      <label htmlFor="voice-pick" className="label">Scripts are written in this voice</label>
      <div className="mt-1 flex gap-2">
        <select id="voice-pick" className="input" value={value || ''} onChange={(e) => onChange(e.target.value || null)}>
          <option value="">Not set — neutral, conversational</option>
          {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <Link to="/voice" className="btn-ghost shrink-0 px-3">{profiles.length ? 'Manage' : 'Teach it my voice'}</Link>
      </div>
      {current?.summary && <p className="mt-2 text-xs text-ink-500">{current.summary}</p>}
    </div>
  );
}
