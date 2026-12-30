import { Dialog } from "@base-ui/react/dialog";
import { useLanguage } from "../i18n/useLanguage.js";

// Comes from the bottom on a phone, and opens in the middle on a computer
export function Sheet({ isOpen, onClose, title, children }) {
    const { t } = useLanguage();

    return (
        <Dialog.Root open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
            <Dialog.Portal>
                <Dialog.Backdrop className="fixed inset-0 z-20 bg-blue-dark/40 dark:bg-page/75 backdrop-blur-[5px] transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0" />
                <Dialog.Popup className="fixed inset-x-0 bottom-0 z-20 max-h-[90dvh] overflow-y-auto overscroll-contain glass rounded-t-panel p-4.5 pb-[calc(1.125rem+env(safe-area-inset-bottom))] outline-none transition-[transform,opacity] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:translate-y-full data-ending-style:duration-200 data-starting-style:translate-y-full computer:inset-x-auto computer:start-1/2 computer:top-[12vh] computer:bottom-auto computer:max-h-[76vh] computer:w-125 computer:-ms-62.5 computer:rounded-panel computer:p-7 computer:data-ending-style:translate-y-0 computer:data-ending-style:scale-[0.97] computer:data-ending-style:opacity-0 computer:data-starting-style:translate-y-0 computer:data-starting-style:scale-[0.97] computer:data-starting-style:opacity-0">
                    <div className="mb-4 flex items-start justify-between gap-4">
                        <Dialog.Title className="pt-1.5 text-[1.375rem] leading-snug font-bold">{title}</Dialog.Title>
                        <Dialog.Close className="touch shrink-0 justify-end font-semibold text-blue hover:underline">{t.close}</Dialog.Close>
                    </div>
                    {children}
                </Dialog.Popup>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
