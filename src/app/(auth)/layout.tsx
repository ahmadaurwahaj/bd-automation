// Auth routes manage their own layout — login centers itself, signup is full-screen wizard
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
