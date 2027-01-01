import { Dialog } from "@base-ui/react/dialog";
import { useLanguage } from "../i18n/useLanguage.js";
import { MenuSign } from "./Icon.jsx";
import { Home, MenuRows } from "./MenuRows.jsx";

// The menu of a phone comes from the side. The cross lies exactly over the three lines that opened it.
export default function Drawer({ user, path, isOpen, onClose }) {
    const { t } = useLanguage();

    return (
        <Dialog.Root open={isOpen} onOpenChange={onClose}>
            <Dialog.Portal>
                <Dialog.Backdrop className="fixed inset-0 z-20 bg-blue-dark/40 transition-opacity duration-420 data-ending-style:opacity-0 data-ending-style:duration-280 data-starting-style:opacity-0 dark:bg-page/75" />
                <Dialog.Popup className="top-bar glass-bar menu-drawer">
                    <div className="menu-top">
                        <Dialog.Close aria-label={t.closeMenu} className="menu-button"><MenuSign shape="cross" /></Dialog.Close>
                        <Dialog.Title className="sr-only">{t.mainMenu}</Dialog.Title>
                        <Home onClick={onClose} />
                    </div>
                    <MenuRows user={user} path={path} onChoose={onClose} />
                </Dialog.Popup>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
