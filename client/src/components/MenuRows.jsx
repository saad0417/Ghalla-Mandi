import { Link, NavLink } from "react-router";
import { toast } from "sonner";
import { useLanguage } from "../i18n/useLanguage.js";
import { visibleMenu } from "../lib/menu.js";
import { flipTheme } from "../lib/theme.js";
import { useSignOut } from "../lib/user.js";
import { Icon } from "./Icon.jsx";
import { Logo } from "./Logo.jsx";
import { ThemeSign } from "./ThemeButton.jsx";

// The sign stays in its place when the side bar is closed, the word fades away
const Words = ({ sign, children }) => <><span className="menu-sign-box">{sign}</span><span className="menu-word">{children}</span></>;

// Every page, and under them what belongs to the person. The same on a computer and on a phone.
export function MenuRows({ user, path, onChoose }) {
    const { t, switchLanguage } = useLanguage();
    const signOut = useSignOut(() => toast.error(t.problem.noConnection));
    const items = visibleMenu(user).filter(({ path: page }) => page !== "/settings"); // that one is under the name
    const at = items.findIndex((item) => path === item.path || path.startsWith(`${item.path}/`));
    const words = items.map(({ word }) => <Words key={word} sign={<Icon of={word} />}>{t.menu[word]}</Words>);

    return (
        <div className="menu-scroll">
            <nav aria-label={t.mainMenu} className="relative">
                <ul className="menu-list">
                    {items.map((item, index) => <li key={item.path}><NavLink to={item.path} onClick={onChoose} className="menu-row">{words[index]}</NavLink></li>)}
                </ul>
                {/* The same words in the colours of the open page. Only the open one is cut out, so the tab and its colours slide together. */}
                <div aria-hidden="true" className={`menu-list menu-open ${at < 0 ? "opacity-0" : ""}`} style={{ "--above": Math.max(at, 0), "--below": items.length - 1 - Math.max(at, 0) }}>
                    {items.map((item, index) => <span key={item.path} className="menu-row">{words[index]}</span>)}
                </div>
            </nav>
            <div className="menu-list menu-end">
                <NavLink to="/settings" onClick={onChoose} className="menu-row menu-person">
                    <Words sign={<bdi aria-hidden="true" className="menu-letter">{Array.from(user.name)[0]}</bdi>}>
                        <bdi className="block truncate">{user.name}</bdi>
                        <span className="block text-small font-medium">{t.menu.settings}</span>
                    </Words>
                </NavLink>
                <button type="button" onClick={switchLanguage} className="menu-row">
                    <Words sign={<Icon of="language" />}><span lang={t.otherLanguageCode}>{t.otherLanguage}</span></Words>
                </button>
                <button type="button" onClick={({ currentTarget }) => flipTheme(currentTarget.firstElementChild)} className="menu-row">
                    <Words sign={<ThemeSign />}><span className="dark:hidden">{t.darkScreen}</span><span className="hidden dark:inline">{t.lightScreen}</span></Words>
                </button>
                <button type="button" disabled={signOut.isPending} onClick={() => signOut.mutate()} className="menu-row">
                    <Words sign={signOut.isPending ? <span className="spinner" aria-hidden="true" /> : <Icon of="signOut" className="rtl:-scale-x-100" />}>{t.signIn.signOut}</Words>
                </button>
            </div>
        </div>
    );
}

export const Home = ({ onClick }) => <Link to="/today" onClick={onClick} className="menu-word touch"><Logo /></Link>;
