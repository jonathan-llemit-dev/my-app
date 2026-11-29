import Navbar from "@/components/Navbar";
import { getOptionalUser } from "@/lib/auth/dal";

/**
 * The navbar needs the current user, and reading cookies is request-time work.
 * The root layout renders this inside <Suspense>, so the page shell streams
 * before the user lookup finishes. `getOptionalUser` treats a database error as
 * "signed out" instead of blanking every page.
 */
export default async function NavbarWithUser() {
  const user = await getOptionalUser();

  return <Navbar user={user ? { id: user.id, name: user.name } : null} />;
}
