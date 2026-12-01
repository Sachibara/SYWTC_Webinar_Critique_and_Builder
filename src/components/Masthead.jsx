import { easternLongDate } from '@/components/FloatingClock';

/** Black-to-buildings masthead used across the SYWTC workspace apps. */
export default function Masthead({ eyebrow, title, children }) {
  return (
    <section className="masthead">
      {eyebrow && <p className="subhead text-gold text-[11px] mb-2">{eyebrow}</p>}
      <h1>{title}</h1>
      <time className="block mt-2 font-alt text-base text-white/90">{easternLongDate()}</time>
      {children && <div className="mt-5">{children}</div>}
    </section>
  );
}
