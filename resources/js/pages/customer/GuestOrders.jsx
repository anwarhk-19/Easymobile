import { Link } from 'react-router-dom';
import { Alert, Button, Empty, PageHeader } from '../../components/ui';
import { guestOrders, trackPath } from '../../lib/guestOrders';
import { useAuth } from '../../lib/auth';
import { useMeta } from '../../lib/hooks';
import { dateTime } from '../../lib/format';

/** Orders placed as a guest on this device. Signing in with the same number shows them all under My orders. */
export default function GuestOrders() {
    const { user } = useAuth();
    const list = guestOrders();
    const phoneLogin = !!useMeta()?.settings?.phone_login;
    return (
        <div className="mx-auto max-w-3xl space-y-4">
            <PageHeader title="Track your orders" subtitle="Orders you placed on this device without signing in." />
            {!user && (phoneLogin
                ? <Alert tone="blue" icon="user" title="See every order in one place">Sign in with the mobile number you ordered with and all your orders appear under My orders. <Link to="/login" className="font-semibold underline">Sign in</Link></Alert>
                : <Alert tone="blue" icon="bag" title="Keep your tracking links">Guest orders are saved on this device. Bookmark an order page to open it on another device.</Alert>)}
            {list.length === 0 ? (
                <Empty icon="bag" title="No guest orders on this device" action={<Button as={Link} to="/search">Browse products</Button>}>If you ordered on another phone, open the tracking link there, or sign in with your number.</Empty>
            ) : (
                <ul className="space-y-3">{list.map((o) => (
                    <li key={o.reference}><Link to={trackPath(o)} className="card flex items-center justify-between gap-3 p-4 hover:border-brand-500">
                        <span><b className="text-slate-900">{o.reference}</b><span className="block text-sm text-slate-600">{o.shop}</span><span className="text-xs text-slate-400">{dateTime(o.created_at)}</span></span>
                        <span className="text-sm font-semibold text-brand-700">Track →</span>
                    </Link></li>
                ))}</ul>
            )}
        </div>
    );
}
