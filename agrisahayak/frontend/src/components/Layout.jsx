import { NavLink, Outlet } from 'react-router';
import { Camera, House, Landmark, MessageCircle, Sprout } from 'lucide-react';

const links = [
  { to: '/', label: 'Home', Icon: House },
  { to: '/farms', label: 'Farms', Icon: Sprout },
  { to: '/advisory', label: 'Advice', Icon: MessageCircle },
  { to: '/schemes', label: 'Schemes', Icon: Landmark },
  { to: '/leaf-analysis', label: 'Leaf check', Icon: Camera },
];

export default function Layout() {
  return (
    <div className="min-h-screen pb-20 md:pb-0 md:pl-56">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:bg-white focus:p-3">Skip to content</a>
      <header className="border-b border-line bg-white px-4 py-3 text-xl font-bold text-leaf">AgriSahayak AI</header>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-white md:inset-y-0 md:right-auto md:w-56 md:flex-col md:gap-1 md:border-t-0 md:border-r md:p-3 md:pt-16">
        {links.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) =>
            `flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-sm md:flex-none md:flex-row md:justify-start md:gap-3 md:px-3 md:text-lg ${isActive ? 'bg-sprout font-bold text-leaf' : ''}`}>
            <Icon aria-hidden="true" size={22} />
            {label}
          </NavLink>
        ))}
      </nav>
      <main id="main" className="mx-auto max-w-3xl p-4 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}
