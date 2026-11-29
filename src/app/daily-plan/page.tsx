'use client';
import { useState } from 'react';
import { AirGate } from '@/components/AirGate';
import { Icon } from '@/components/Icon';
import { ProfileWizard } from '@/components/ProfileWizard';
import { fmtHour } from '@/lib/aqi';
import { PERIODS, periodOf, type PlanItem } from '@/lib/rules/plan';
import { usePlan } from '@/lib/usePlan';
import type { AirPayload } from '@/lib/types';

const PRI = { high: 'High priority', med: 'Medium priority', low: 'Routine' } as const;
const WORK = { Indoors: 'Mostly indoors', Outdoors: 'Mostly outdoors', Mixed: 'A mix', Home: 'At home' } as const;

function icon(x: PlanItem, mode: string): string {
  if (x.cat === 'Commute') return ({ 'Two-wheeler': 'bike', 'Metro / bus': 'train', Car: 'car', 'Walk or cycle': 'walk', 'Work from home': 'home' } as Record<string, string>)[mode] ?? 'compass';
  return ({ Morning: 'sunrise', Workday: 'brief', Lunch: 'sun', Exercise: 'activity', Family: 'users', Cooking: 'flame', Evening: 'moon' } as Record<string, string>)[x.cat] ?? 'sun';
}

function Plan({ air }: { air: AirPayload }) {
  const { profile, setProfile, plan, done, toggle, setMany } = usePlan(air);
  const [open, setOpen] = useState(false);
  const total = plan.length, doneN = plan.filter((x) => done[x.id]).length, pct = total ? Math.round((doneN / total) * 100) : 0;
  const fam = plan.filter((x) => x.who).length;
  const chips = profile ? [profile.mode, profile.mode === 'Work from home' ? null : `${fmtHour(profile.leave)} – ${fmtHour(profile.back)}`, WORK[profile.work], profile.exercise ? `${profile.exerciseTypes.join(', ')} at ${fmtHour(profile.exerciseHour)}` : 'No regular exercise', profile.family.length ? `${profile.family.length} ${profile.family.length > 1 ? 'family members' : 'family member'}` : 'Just you'].filter(Boolean) as string[] : [];
  return (
    <>
      <div className="grid">
        <section className="card c8 pz" aria-labelledby="hp">
          <h2 id="hp" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Icon name="spark" size={18} /> {profile ? 'Your plan is personalised' : 'Make this plan yours'}</h2>
          {profile ? (<>
            <div className="chips2">{chips.map((c) => <span key={c} className="chip2">{c}</span>)}</div>
            <p className="note" style={{ margin: '10px 0 12px' }}>Timings, exercise and family advice follow these details.{fam ? ` ${fam} tips are tailored to your household.` : ''} Stored on this device only.</p>
            <button className="btn" onClick={() => setOpen(true)}>Edit my details</button>
          </>) : (<>
            <p style={{ margin: '0 0 6px' }}>Answer a few quick questions and the plan will follow your commute, work, exercise and household. Skip anything you like, and add more later.</p>
            <p className="note" style={{ margin: '0 0 14px' }}>Takes about a minute. Health details stay on your device.</p>
            <button className="btn pri2" onClick={() => setOpen(true)}><Icon name="spark" size={16} /> Personalise my plan</button>
          </>)}
        </section>
        <section className="card c4 prog"><div className="ring" style={{ '--p': pct }}><span>{pct}%</span></div><div><b>{doneN} of {total} done</b><div className="note" style={{ margin: '4px 0 0' }}>Tick the circle on a card when it is done.</div></div></section>
      </div>
      <div className="pgrid">
        {PERIODS.map((P, pi) => {
          const items = plan.filter((x) => periodOf(x.hour) === pi);
          if (!items.length) return null;
          const dn = items.filter((x) => done[x.id]).length, all = dn === items.length;
          return (
            <section className="pcard" key={P.name} aria-labelledby={`pp${pi}`}>
              <div className="pch"><span className="pi"><Icon name={P.icon} /></span><div><h3 id={`pp${pi}`}>{P.name}</h3><small>{P.range}</small></div><span className="cnt">{dn}/{items.length} done</span>
                <button className="mka" onClick={() => setMany(items.map((x) => x.id), !all)}>{all ? 'Clear' : 'Mark all'}</button></div>
              <div className="acts">
                {items.map((x) => (
                  <article key={x.id} className={`act2 p-${x.priority} ${done[x.id] ? 'done' : ''}`}>
                    <span className="ai"><Icon name={icon(x, profile?.mode ?? 'Two-wheeler')} size={18} /></span>
                    <div className="ab">
                      <div className="am2"><span>{x.cat}{x.who && <> · <b className="who">For {x.who}</b></>} · around {fmtHour(x.hour)}</span><span className={`pri ${x.priority}`}>{PRI[x.priority]}</span></div>
                      <h4>{x.title}</h4><p><b>Why</b> {x.why}</p><p><b>Impact</b> {x.impact}</p>
                    </div>
                    <input className="chk" type="checkbox" checked={!!done[x.id]} onChange={() => toggle(x.id)} aria-label={`Mark done: ${x.title}`} />
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      {open && <ProfileWizard initial={profile} onClose={() => setOpen(false)} onSave={(p) => { setProfile(p); setOpen(false); }} onDelete={() => { setProfile(null); setOpen(false); }} />}
    </>
  );
}
export default function DailyPlanPage() { return <AirGate>{(air) => <Plan air={air} />}</AirGate>; }
