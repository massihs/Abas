import { FOCUS_AREAS, type Me, type TherapistCard, toLatinDigits } from '@mindset/shared';
import { useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../lib/api.ts';
import { setSession, useAct, useApi, useTitle } from '../lib/hooks.tsx';
import { Avatar, cx, Field, Load, Modal, Name, NumberInput, Password } from '../ui/kit.tsx';
import { isLight, MOOD_VIEWS } from '../ui/art.tsx';
import { nowView, Scene } from '../ui/hero.tsx';
import { Mark } from '../ui/weather.tsx';
import { CrisisHelp } from '../shared/help.tsx';

interface Meta { demo: { role: string; name: string; phone: string; password: string }[] | null; therapists: TherapistCard[] }

export function Auth() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [step, setStep] = useState(0);
  const [help, setHelp] = useState(false);
  const meta = useApi<Meta>('/meta');
  useTitle(mode === 'login' ? 'ورود' : 'ساخت حساب');
  useEffect(() => { const t = setInterval(() => setStep((n) => n + 1), 7000); return () => clearInterval(t); }, []);
  // The same garden through the hour it is now, then sun, rain and a clearing sky.
  const view = [nowView(), MOOD_VIEWS[5]!, MOOD_VIEWS[2]!, MOOD_VIEWS[4]!][step % 4]!;
  return (
    <main className="auth">
      <div className="auth-form"><div className="stack lg">
        <div className="brand"><Mark />MINDSET</div>
        {mode === 'login' ? <Login meta={meta.data} onRegister={() => setMode('register')} /> : <Load q={meta}>{(m) => <Register therapists={m.therapists} onLogin={() => setMode('login')} />}</Load>}
        <button className="btn quiet sm" style={{ color: 'var(--rose)' }} onClick={() => setHelp(true)}>همین حالا به کمک فوری نیاز دارید؟</button>
      </div></div>
      <section className="sky" data-light={isLight(view.hour)}><Scene view={view} peak={0.4} ground="var(--ridge, transparent)" /><div className="sky-top"><h1>هوای دلتان را هر روز ببینید</h1><p>همراهی آرام میان جلسه‌های درمان: ثبت حال، تمرین‌های کوتاه و گفت‌وگویی پیوسته با درمانگر.</p></div></section>
      {help && <CrisisHelp onClose={() => setHelp(false)} />}
    </main>
  );
}

function useSignIn(path: string) {
  const client = useQueryClient();
  const go = useNavigate();
  return useAct((body: object) => api.post<{ me: Me }>(path, body), { onDone: ({ me }) => { setSession(client, me); void go('/', { replace: true }); } });
}

function Login({ meta, onRegister }: { meta?: Meta; onRegister: () => void }) {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [forgot, setForgot] = useState(false);
  const login = useSignIn('/auth/login');
  const submit = (e: FormEvent) => { e.preventDefault(); login.mutate({ phone, password }); };
  return (
    <>
      <div><h1>خوش آمدید</h1><p className="muted">با شماره‌ی موبایل وارد شوید.</p></div>
      <form className="form" onSubmit={submit}>
        <Field label="شماره‌ی موبایل"><input className="input" required inputMode="tel" autoComplete="username" dir="ltr" style={{ textAlign: 'right' }} placeholder="۰۹۱۲ ۱۲۳ ۴۵۶۷" value={phone} onChange={(e) => setPhone(persian(e.target.value))} /></Field>
        <Field label="رمز عبور"><Password required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <button className="btn primary block" disabled={login.isPending}>{login.isPending ? 'در حال ورود…' : 'ورود'}</button>
      </form>
      <div className="row between wrap"><button className="btn quiet sm" onClick={onRegister}>ساخت حساب تازه</button><button className="btn quiet sm" onClick={() => setForgot(true)}>رمز را فراموش کرده‌ام</button></div>
      {meta?.demo && (
        <div className="notice" style={{ display: 'grid' }}><span>نسخه‌ی نمایشی با داده‌های ساختگی. با یک لمس وارد شوید:</span>
          <div className="row wrap">{meta.demo.map((d) => <button key={d.phone} className="btn sm" disabled={login.isPending} onClick={() => login.mutate({ phone: d.phone, password: d.password })}>{d.role === 'patient' ? 'ورود مراجع: ' : 'ورود درمانگر: '}<Name>{d.name}</Name></button>)}</div>
        </div>
      )}
      {forgot && <Modal title="بازیابی رمز" onClose={() => setForgot(false)}><p>برای حفظ محرمانگی، رمز از طریق درمانگر شما بازنشانی می‌شود. با او تماس بگیرید تا رمز موقت دریافت کنید؛ در اولین ورود رمز تازه‌ای انتخاب خواهید کرد.</p></Modal>}
    </>
  );
}
const persian = (v: string) => toLatinDigits(v).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);

function Register({ therapists, onLogin }: { therapists: TherapistCard[]; onLogin: () => void }) {
  const open = therapists.filter((t) => t.accepting);
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ name: '', phone: '', password: '', birthYear: null as number | null, focus: [] as string[], therapistId: open[0]?.id ?? '', consent: false });
  const set = (patch: Partial<typeof f>) => setF({ ...f, ...patch });
  const register = useSignIn('/auth/register');
  const submit = (e: FormEvent) => { e.preventDefault(); if (step === 0) setStep(1); else register.mutate(f); };
  return (
    <>
      <div><h1>{step === 0 ? 'ساخت حساب' : 'همراه شما'}</h1><p className="muted">{step === 0 ? 'چند مشخصه‌ی کوتاه برای شروع.' : 'درمانگر و موضوع‌هایی را که برایتان مهم‌اند انتخاب کنید.'}</p></div>
      <form className="form" onSubmit={submit}>
        {step === 0 ? (
          <>
            <Field label="نام و نام خانوادگی"><input className="input" required minLength={2} maxLength={80} autoComplete="name" value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label="شماره‌ی موبایل"><input className="input" required inputMode="tel" autoComplete="tel" dir="ltr" style={{ textAlign: 'right' }} value={f.phone} onChange={(e) => set({ phone: persian(e.target.value) })} /></Field>
            <Field label="رمز عبور" hint="دست‌کم ۸ نویسه"><Password required minLength={8} autoComplete="new-password" value={f.password} onChange={(e) => set({ password: e.target.value })} /></Field>
            <Field label="سال تولد (اختیاری)"><NumberInput value={f.birthYear} max={1400} onChange={(birthYear) => set({ birthYear })} placeholder="۱۳۷۰" /></Field>
            <button className="btn primary block">ادامه</button>
          </>
        ) : (
          <>
            <div className="stack sm" role="radiogroup" aria-label="درمانگر">{open.map((t) => (
              <button type="button" key={t.id} role="radio" aria-checked={f.therapistId === t.id} className="pick" onClick={() => set({ therapistId: t.id })}><Avatar name={t.name} /><span><b><Name>{t.name}</Name></b><span className="small muted" style={{ display: 'block' }}>{t.title}</span></span></button>
            ))}</div>
            <div className="stack sm"><b>موضوع‌های مهم برای شما <span className="faint small">تا ۵ مورد، اختیاری</span></b><FocusPicker value={f.focus} onChange={(focus) => set({ focus })} /></div>
            <label className="check"><input type="checkbox" required checked={f.consent} onChange={(e) => set({ consent: e.target.checked })} /><span className="small">می‌پذیرم که درمانگر انتخابی من ثبت حال، تمرین‌ها و گزارش‌هایم را ببیند. نوشته‌های دفترچه فقط با انتخاب خودم به اشتراک گذاشته می‌شوند و هر زمان بخواهم می‌توانم دسترسی را قطع کنم.</span></label>
            <div className="row"><button className="btn primary grow" disabled={register.isPending || !f.therapistId}>ساخت حساب</button><button type="button" className="btn" onClick={() => setStep(0)}>بازگشت</button></div>
          </>
        )}
      </form>
      <button className="btn quiet sm" onClick={onLogin}>حساب دارم؛ ورود</button>
    </>
  );
}
export function FocusPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return <div className="chips">{FOCUS_AREAS.map((a) => { const on = value.includes(a); return <button type="button" key={a} className={cx('chip', on && 'on')} aria-pressed={on} disabled={!on && value.length >= 5} onClick={() => onChange(on ? value.filter((x) => x !== a) : [...value, a])}>{a}</button>; })}</div>;
}
