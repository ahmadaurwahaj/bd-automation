// Bypass the (auth) layout's centering container — the wizard handles its own layout
export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
