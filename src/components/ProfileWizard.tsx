'use client';
import { useState } from 'react';
import { fmtHour } from '@/lib/aqi';
import { DEFAULT_PROFILE, type FamilyMember, type Mode, type Profile, type Role, type Work } from '@/lib/profile';
import { Icon } from './Icon';

const MODES: Mode[] = ['Two-wheeler', 'Metro / bus', 'Car', 'Walk or cycle', 'Work from home'];
const WORK: [Work, string][] = [['Indoors', 'Mostly indoors'], ['Outdoors', 'Mostly outdoors'], ['Mixed', 'A mix'], ['Home', 'At home']];
const TYPES = ['Walking', 'Running', 'Cycling', 'Yoga or gym'];
const TIMES: [number, string][] = [[6, '5–7 am'], [8, '7–9 am'], [18, '5–7 pm'], [20, '7–9 pm']];
const CONDITIONS = ['Asthma', 'Heart condition', 'Other breathing issue'];
const TITLES = ['Your day', 'Movement', 'Your household', 'All set'];
const HINTS = ['A quick start. Skip anything you like.', 'Nice. Two more to go.', 'Almost there.', 'Ready to build your plan.'];

/** Four short steps, all optional. Details stay in the browser (localStorage). */
export function ProfileWizard({ initial, onSave, onDelete, onClose }: { initial: Profile | null; onSave: (p: Profile) => void; onDelete: () => void; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Profile>(initial ?? DEFAULT_PROFILE);
  const [p, setP] = useState<FamilyMember>({ name: '', role: 'Child', conditions: [] });
  const pill = (on: boolean, label: string, click: () => void) => <button key={label} type="button" className="pl" aria-pressed={on} onClick={click}>{label}</button>;
  const hours = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const addPerson = (family: FamilyMember[]) => (p.name.trim() || p.conditions.length) && family.length < 8 ? [...family, { ...p, name: p.name.trim().slice(0, 30) }] : family;
  const next = () => { if (step === 2) { setD((x) => ({ ...x, family: addPerson(x.family) })); setP({ name: '', role: p.role, conditions: [] }); } setStep((s) => Math.min(3, s + 1)); };
  const finish = () => onSave({ ...d, family: addPerson(d.family) });
  const toggleType = (t: string) => setD((x) => { const cur = x.exerciseTypes; const nx = cur.includes(t) ? cur.filter((y) => y !== t) : [...cur, t]; return { ...x, exerciseTypes: nx.length ? nx : cur }; });

  return (
    <div className="ov">
      <div className="dlg" role="dialog" aria-modal="true" aria-labelledby="mt">
        <button className="xb" style={{ float: 'right' }} onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        <div className="sub2" style={{ margin: 0 }}>Step {step + 1} of 4 · about a minute</div>
        <div className="stp">{[0, 1, 2, 3].map((i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
        <h2 id="mt" tabIndex={-1}>{TITLES[step]}</h2><p className="sub2">{HINTS[step]}</p>

        {step === 0 && (<>
          <div className="q"><label>How do you usually get around?</label><div className="prof">{MODES.map((m) => pill(d.mode === m, m, () => setD({ ...d, mode: m })))}</div></div>
          <div className="q"><label>Roughly when do you leave and come back?</label>
            <div className="prof">
              <select className="ctl" aria-label="Leave home" value={d.leave} onChange={(e) => setD({ ...d, leave: +e.target.value })}>{hours(5, 11).map((h) => <option key={h} value={h}>{fmtHour(h)}</option>)}</select><span>to</span>
              <select className="ctl" aria-label="Return home" value={d.back} onChange={(e) => setD({ ...d, back: +e.target.value })}>{hours(15, 22).map((h) => <option key={h} value={h}>{fmtHour(h)}</option>)}</select>
            </div></div>
          <div className="q"><label>Where do you spend your working day?</label><div className="prof">{WORK.map(([v, l]) => pill(d.work === v, l, () => setD({ ...d, work: v })))}</div></div>
        </>)}

        {step === 1 && (<>
          <div className="q"><label>Do you exercise or walk regularly?</label><div className="prof">{pill(d.exercise, 'Yes', () => setD({ ...d, exercise: true }))}{pill(!d.exercise, 'No', () => setD({ ...d, exercise: false }))}</div></div>
          {d.exercise ? (<>
            <div className="q"><label>What do you do? <small>Pick all that apply</small></label><div className="prof">{TYPES.map((t) => pill(d.exerciseTypes.includes(t), t, () => toggleType(t)))}</div></div>
            <div className="q"><label>When do you usually do it?</label><div className="prof">{TIMES.map(([v, l]) => pill(d.exerciseHour === v, l, () => setD({ ...d, exerciseHour: v })))}</div></div>
          </>) : <p className="sub2">No problem. We will still suggest gentle ways to stay active on clean-air days.</p>}
        </>)}

        {step === 2 && (<>
          <p className="sub2">Optional. Add children, older adults or anyone with a health condition so advice fits them. This stays on your device.</p>
          {d.family.length > 0 && <ul className="fml">{d.family.map((m, i) => (
            <li className="fm" key={i}><span><Icon name={m.role === 'Child' ? 'users' : 'user'} size={16} /> <b>{m.name || m.role}</b> · {m.role}{m.conditions.length ? ` · ${m.conditions.join(', ')}` : ''}</span>
              <button className="xb" onClick={() => setD({ ...d, family: d.family.filter((_, j) => j !== i) })} aria-label={`Remove ${m.name || m.role}`}><Icon name="x" size={14} /></button></li>))}</ul>}
          <div className="q"><label>Add a person</label><div className="prof">{(['Child', 'Adult', 'Older adult'] as Role[]).map((r) => pill(p.role === r, r, () => setP({ ...p, role: r })))}</div></div>
          <div className="q"><input className="ctl" style={{ width: '100%' }} maxLength={30} placeholder="Name (optional)" aria-label="Name (optional)" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></div>
          <div className="q"><label>Any health condition? (optional)</label><div className="prof">{CONDITIONS.map((c) => pill(p.conditions.includes(c), c, () => setP({ ...p, conditions: p.conditions.includes(c) ? p.conditions.filter((x) => x !== c) : [...p.conditions, c] })))}</div></div>
          <button className="btn" onClick={() => { setD({ ...d, family: addPerson(d.family) }); setP({ name: '', role: p.role, conditions: [] }); }}><Icon name="plus" size={16} /> Add person</button>
        </>)}

        {step === 3 && (
          <ul className="fml">
            <li className="fm"><span><b>Commute</b> · {d.mode}{d.mode === 'Work from home' ? '' : `, ${fmtHour(d.leave)} out, ${fmtHour(d.back)} back`}</span></li>
            <li className="fm"><span><b>Work</b> · {WORK.find(([v]) => v === d.work)?.[1]}</span></li>
            <li className="fm"><span><b>Exercise</b> · {d.exercise ? `${d.exerciseTypes.join(', ')} around ${fmtHour(d.exerciseHour)}` : 'Not regularly'}</span></li>
            <li className="fm"><span><b>Household</b> · {d.family.length ? d.family.map((m) => m.name || m.role).join(', ') : 'Just you'}</span></li>
          </ul>
        )}

        <div className="foot">
          <div>{step > 0 && <button className="btn" onClick={() => setStep(step - 1)}>Back</button>}{step === 3 && initial && <button className="xb" style={{ textDecoration: 'underline', marginLeft: 8 }} onClick={onDelete}>Delete my details</button>}</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {step < 3 ? (<><button className="btn" onClick={next}>Skip</button><button className="btn pri2" onClick={next}>Next</button></>) : <button className="btn pri2" onClick={finish}><Icon name="spark" size={16} /> Create my plan</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
