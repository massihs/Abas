import { Modal } from '../ui/kit.tsx';

const LINES = [
  { number: '۱۴۸۰', tel: '1480', name: 'صدای مشاور', text: 'مشاوره‌ی تلفنی سازمان بهزیستی' },
  { number: '۱۲۳', tel: '123', name: 'اورژانس اجتماعی', text: 'بحران‌های فردی، خانوادگی و خشونت' },
  { number: '۱۱۵', tel: '115', name: 'اورژانس', text: 'خطر فوری جانی' },
];
export function CrisisHelp({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="کمک فوری" onClose={onClose}>
      <div className="stack">
        <p>اگر به آسیب زدن به خود یا دیگری فکر می‌کنید یا در خطر هستید، همین حالا تماس بگیرید. لازم نیست تنها بمانید.</p>
        {LINES.map((l) => <a key={l.tel} className="help-line" href={`tel:${l.tel}`}><span><strong>{l.name}</strong><span className="small muted" style={{ display: 'block' }}>{l.text}</span></span><b>{l.number}</b></a>)}
        <p className="small muted">پیام‌ها و ثبت‌های این برنامه در لحظه دیده نمی‌شوند و جای کمک فوری را نمی‌گیرند.</p>
      </div>
    </Modal>
  );
}
