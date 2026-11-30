export type NavLink = {
  href: string;
  label: string;
};

export const primaryLinks: NavLink[] = [
  { href: "/", label: "Home" },
  { href: "/projects", label: "Projects" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export const demoLinks: NavLink[] = [
  { href: "/products", label: "Products" },
  { href: "/products-loading/1", label: "Loading demo" },
  { href: "/products-combined/1", label: "Combined streaming" },
  { href: "/revalidation", label: "Revalidation" },
  { href: "/rendering", label: "Rendering" },
  { href: "/crud", label: "CRUD" },
];

// A link is active on its own page and on every page nested below it:
// "/projects" stays highlighted at "/projects/view/react-fundamentals".
// The trailing "/" in the prefix check is what keeps "/" from matching
// every route (it becomes "//", which no path starts with).
export function isActiveLink(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
