/** Typographic SYWTC wordmark (Big Shoulders Display Black), per the brand guide's primary/secondary logo. */
export default function Wordmark({ className = '', inverted = false, size = 'md' }) {
  const s = { sm: 'text-lg', md: 'text-2xl', lg: 'text-5xl sm:text-6xl' }[size];
  return (
    <span aria-label="Speak Your Way To Cash" className={`inline-block font-display font-black uppercase leading-[0.85] ${s} ${inverted ? 'text-white' : 'text-ink'} ${className}`}>
      <span className="block">Speak Your</span>
      <span className="block">Way To Ca<span aria-hidden="true">$</span><span className="sr-only">s</span>h</span>
    </span>
  );
}
