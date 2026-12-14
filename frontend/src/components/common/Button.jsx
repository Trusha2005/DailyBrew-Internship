export default function Button({ children, type = 'button', variant = 'primary', className = '', ...props }) {
  const style = variant === 'secondary'
    ? 'border-border-strong bg-vanilla text-espresso hover:bg-cream'
    : 'border-transparent bg-espresso text-vanilla hover:bg-coffee';

  return (
    <button
      type={type}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-control border px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${style} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
