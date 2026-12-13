export default function Alert({ children }: { children: React.ReactNode }) {
  return <p role="alert" className="mt-0 rounded-xl border border-bad p-2 text-sm text-bad">{children}</p>;
}
