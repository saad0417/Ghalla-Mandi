import { useOutletContext } from "react-router";
import { Banks } from "../components/Banks.jsx";
import { ButtonLink } from "../components/Button.jsx";
import { Choice } from "../components/Field.jsx";
import { Loaded, LoadingRows } from "../components/Loading.jsx";
import { NewPassword } from "../components/NewPassword.jsx";
import { Title } from "../components/Page.jsx";
import { Line, Lines, Part } from "../components/Part.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { useTeam } from "../lib/data.js";
import { can } from "../lib/menu.js";
import { changeTheme, useTheme } from "../lib/theme.js";

function You({ user }) {
    const { t } = useLanguage();

    return (
        <Part title={t.settings.you} text={t.settings.youText}>
            <p className="text-[1.625rem] leading-tight font-bold wrap-break-word"><bdi>{user.name}</bdi></p>
            <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5 computer:text-name">
                <dt className="text-second">{t.signIn.email}</dt>
                <dd className="font-semibold wrap-anywhere"><bdi>{user.email}</bdi></dd>
                <dt className="text-second">{t.settings.work}</dt>
                <dd className="font-semibold">{t.settings.role[user.role]}</dd>
            </dl>
            <div className="mt-5">
                <NewPassword button={t.settings.changePassword} path="/auth/change-password" asksOld hint={t.settings.otherDevices} />
            </div>
        </Part>
    );
}

function Look() {
    const { t, direction, switchLanguage } = useLanguage();
    const theme = useTheme();
    const language = direction === "rtl" ? "ur" : "en";
    const pick = (picked) => (input) => { if (input) input.checked = input.value === picked; };

    return (
        <Part title={t.settings.look} text={t.settings.lookText}>
            <div className="-mb-5 gap-8 computer:grid computer:grid-cols-2">
                <Choice
                    label={t.settings.language}
                    name="language"
                    options={[{ value: "en", text: <span lang="en">English</span> }, { value: "ur", text: <span lang="ur">اردو</span> }]}
                    ref={pick(language)}
                    onChange={switchLanguage}
                />
                <Choice
                    label={t.settings.screen}
                    name="theme"
                    options={[{ value: "light", text: t.settings.light }, { value: "dark", text: t.settings.dark }]}
                    ref={pick(theme)}
                    onChange={({ target }) => changeTheme(target.value, target.parentElement)}
                />
            </div>
        </Part>
    );
}

function Team({ user }) {
    const { t } = useLanguage();
    const team = useTeam();

    return (
        <Part title={t.settings.team} text={t.settings.teamText} action={<ButtonLink look="second" to="team/new">{t.settings.addPerson}</ButtonLink>}>
            <Loaded from={team} loading={<LoadingRows count={3} />}>
                {(people) => (
                    <Lines>
                        {people.toSorted((a, b) => a.name.localeCompare(b.name)).map(({ _id, name, role, isActive }) => (
                            <Line
                                key={_id}
                                // Only the owner can change an owner
                                to={role !== "SUPER_ADMIN" || user.role === "SUPER_ADMIN" ? `team/${_id}` : undefined}
                                title={name}
                                note={t.settings.role[role]}
                                isOff={!isActive}
                            />
                        ))}
                    </Lines>
                )}
            </Loaded>
        </Part>
    );
}

export default function Settings() {
    const { t } = useLanguage();
    const user = useOutletContext();

    return (
        <>
            <Title>{t.menu.settings}</Title>
            <You user={user} />
            <Look />
            {can(user, "USER_MANAGE") && <Team user={user} />}
            {can(user, "BANK_MANAGE") && <Banks />}
            {can(user, "ACTIVITY_VIEW") && <Part title={t.activity.title} text={t.activity.text}><ButtonLink look="second" to="activity">{t.activity.open}</ButtonLink></Part>}
        </>
    );
}
