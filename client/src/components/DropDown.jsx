import { Menu } from "@base-ui/react/menu";
import { Link } from "react-router";

// An item with a path is a link, the others do something
export default function DropDown({ label, items, className }) {
    return (
        <Menu.Root>
            <Menu.Trigger className={className}>{label}</Menu.Trigger>
            <Menu.Portal>
                <Menu.Positioner align="end" sideOffset={6} className="z-10">
                    <Menu.Popup className="min-w-52 origin-(--transform-origin) glass rounded-panel p-2 text-body outline-none transition-[transform,opacity] duration-150 ease-out data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0">
                        {items.map(({ path, text, onClick }) => (
                            <Menu.Item
                                key={text}
                                render={path && <Link to={path} />}
                                onClick={onClick}
                                className="flex min-h-12 w-full cursor-pointer items-center rounded-box px-4 text-start outline-none data-highlighted:bg-blue-light data-highlighted:text-blue"
                            >
                                {text}
                            </Menu.Item>
                        ))}
                    </Menu.Popup>
                </Menu.Positioner>
            </Menu.Portal>
        </Menu.Root>
    );
}
